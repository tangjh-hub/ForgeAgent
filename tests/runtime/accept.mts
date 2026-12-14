import assert from "node:assert/strict"
import {spawn} from "node:child_process"
import {mkdtempSync,readFileSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {fileURLToPath} from "node:url"
import {setTimeout as delay} from "node:timers/promises"
import {open,load,submit} from "../../src/storage/sqlite.mts"
import {create} from "../../src/runtime/task.mts"
import {approve,cancel} from "../../src/runtime/control.mts"
import {tickets} from "../../src/runtime/idempotency.mts"
import {drain,work} from "../../src/runtime/worker.mts"
import {claim} from "../../src/runtime/scheduler.mts"
import {checkpoint} from "../../src/runtime/checkpoint.mts"
import {Transient} from "../../src/runtime/retry.mts"
import {inspect} from "../../src/dcim/inspection.mts"

const dir=mkdtempSync(join(tmpdir(),"forge-durable-"))
const db=open(join(dir,"tasks.db"))
const out=tickets(join(dir,"orders.db"))
function child(mode:string,crash=false) {
  return new Promise<string>((resolve,reject)=>{
    const path=fileURLToPath(new URL("./child.mts",import.meta.url))
    const p=spawn(process.execPath,["--experimental-strip-types",path,mode],{
      cwd:dir,timeout:20000,env:{...process.env,FORGE_TEST:"1"}
    })
    let log="",err=""
    p.stdout.on("data",s=>log+=s)
    p.stderr.on("data",s=>err+=s)
    p.on("error",reject)
    p.on("close",(code,signal)=>{
      if(crash?signal==="SIGKILL":code===0) resolve(log.trim())
      else reject(Error(mode+" "+code+" "+signal+" "+err))
    })
  })
}
const count=()=>out.prepare("SELECT count(*) AS n FROM orders").get()!.n
try {
  submit(db,create("dcim"))
  await child("crash137",true)
  assert.equal(load(db,"dcim").cursor,137)
  await child("resume")
  const calls=readFileSync(join(dir,"calls.log"),"utf8").trim().split("\n").map(Number)
  assert.deepEqual(calls,Array.from({length:300},(_,i)=>i+1))
  const waiting=load(db,"dcim")
  assert.equal(waiting.state,"WAITING")
  assert.equal(waiting.owner,"")
  assert.ok(waiting.epoch>=2)
  console.log("强杀后接管 137 →",calls[137],"共",calls.length,"台，逐项无重查")
  await child("restart")
  assert.deepEqual(load(db,"dcim"),waiting)
  assert.throws(()=>approve(db,"dcim","wrong"),/摘要/)
  assert.equal(count(),0)
  approve(db,"dcim",waiting.digest)
  await child("lostReceipt",true)
  assert.equal(count(),1)
  assert.equal(load(db,"dcim").state,"ISSUING")
  await child("reconcile")
  assert.equal(load(db,"dcim").state,"DONE")
  assert.equal(count(),1)
  assert.equal(load(db,"dcim").receipt,"inspection/dcim/v1")
  assert.throws(()=>approve(db,"dcim",waiting.digest))
  console.log("审批重启、错摘要、下游提交后强杀、对账通过，工单 1 张")

  submit(db,create("race"))
  assert.deepEqual((await Promise.all([child("race"),child("race")])).sort(),["lost","won"])
  cancel(db,"race")
  submit(db,create("expired",1))
  const stale=claim(db,120)!
  await delay(155)
  const fresh=claim(db)!
  assert.ok(fresh.epoch>stale.epoch)
  assert.throws(()=>checkpoint(db,stale,1,"过期结果"),/租约/)
  cancel(db,"expired")
  submit(db,create("heart",1))
  await work(db,{lease:240,query:async n=>{
    await delay(400)
    assert.equal(claim(db),undefined)
    return inspect(n)
  }})
  assert.equal(load(db,"heart").epoch,1)
  assert.equal(load(db,"heart").state,"WAITING")
  console.log("双进程争抢、租约过期、拒绝迟到提交、心跳续租通过")

  submit(db,create("slow",1))
  let attempts=0
  await drain(db,{timeout:40,query:async n=>{
    attempts++
    if(attempts===1) return new Promise<string>(()=>{})
    if(attempts===2) throw new Transient()
    return inspect(n)
  }})
  assert.equal(attempts,3)
  assert.equal(load(db,"slow").state,"WAITING")
  submit(db,create("fail",1))
  await drain(db,{query:async()=>{throw new Transient()}})
  assert.equal(load(db,"fail").attempt,4)
  assert.equal(load(db,"fail").state,"FAILED")
  submit(db,create("stop",10))
  let started=0
  await drain(db,{query:async n=>{
    started++
    if(n===2) cancel(db,"stop")
    return inspect(n)
  }})
  assert.equal(started,2)
  assert.equal(load(db,"stop").cursor,1)
  assert.equal(load(db,"stop").state,"CANCELLED")
  for (const t of [{...create("deny"),allowed:false},{...create("cost"),budget:0},{...create("late"),deadline:0}]) {
    submit(db,t)
    await drain(db)
    assert.equal(load(db,t.id).state,"FAILED")
  }
  console.log("超时退避、第 4 次失败停止、取消、权限、预算及截止时间通过")
} finally {
  db.close()
  out.close()
  rmSync(dir,{recursive:true,force:true})
}
