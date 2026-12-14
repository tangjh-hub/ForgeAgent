import {setTimeout as delay} from "node:timers/promises"
import {join} from "node:path"
import {mkdirSync} from "node:fs"
import {open,submit,save,load,tx} from "../storage/sqlite.mts"
import {create,type Task} from "../runtime/task.mts"
import {claim} from "../runtime/scheduler.mts"
import {guard,heartbeat,release} from "../runtime/lease.mts"
import {handle,reserve,bounded} from "../runtime/retry.mts"
import {approve,cancel} from "../runtime/control.mts"
import {summary,issue,tickets} from "../runtime/idempotency.mts"
import {report,type Report} from "./report.mts"
import {collect,summarize,type Reading} from "./evidence.mts"
import {timing} from "./timing.mts"

export const modes=["normal","early","timeout","crash","waiting","receipt","denied"]
export function lab(dir:string,mode="normal"){
  mkdirSync(dir,{recursive:true,mode:0o700})
  const clock=timing(dir)
  const db=open(join(dir,"lab.db"))
  const out=tickets(join(dir,"tickets.db"))
  const id="A-UPS-24h"
  // 每个目录一项任务。独立明细表支持乱序完成，results 只存最终验收过的有序副本。
  db.exec("CREATE TABLE IF NOT EXISTS readings(n INTEGER PRIMARY KEY,body TEXT NOT NULL)")
  const read=()=>db.prepare("SELECT body FROM readings ORDER BY n").all()
    .map(r=>JSON.parse(String(r.body)) as Reading)
  function start(){
    const t=create(id)
    t.allowed=mode!=="denied"
    clock.sync("submit","A 园区 · 300 台",()=>submit(db,t))
  }
  function status(){
    const t=load(db,id) as Task&{attachment?:string}
    const order=out.prepare("SELECT k,digest FROM orders").all()
    return {state:t.state,epoch:t.epoch,done:read().length,digest:t.digest,
      receipt:t.receipt,orders:order.length,
      report:t.attachment?JSON.parse(t.attachment) as Report:null}
  }
  function check(t:Task,token:Task){
    guard(t,token)
    if(!t.allowed||t.deadline<=Date.now())throw Error("权限或时限失效")
  }
  function accept(token:Task,rows:Reading[],draft:Report){
    return tx(db,()=>{
      const t=load(db,id) as Task&{attachment?:string}
      check(t,token)
      const insert=db.prepare("INSERT INTO results VALUES(?,?,?)")
      for(const row of rows)insert.run(id,row.n,JSON.stringify(row)+(summarize(row).review?" 待复核":" 正常"))
      t.cursor=rows.length
      t.attachment=JSON.stringify(draft)
      t.digest=summary(db,t).digest
      release(t)
      return save(db,t,"WAITING","专项报告待批准")
    })
  }
  async function work(){
    const ms=mode==="normal"?5000:1200
    while(true){
      const token=clock.sync("claim","校验权限、恢复租约",()=>claim(db,ms))
      if(!token){
        const row=db.prepare("SELECT due FROM queue WHERE id=?").get(id)
        if(!row)return status()
        await clock.measure("sleep","等待旧租约或退避到期",()=>delay(Math.max(1,Number(row.due)-Date.now())))
        continue
      }
      if(token.state==="ISSUING"){
        clock.sync("issue","按业务键查询后提交",()=>issue(db,out,token,()=>{
          if(mode==="receipt"&&token.epoch===2){
            clock.log("lost",performance.timeOrigin+performance.now(),"工单已创建，任务未记账")
            process.kill(process.pid,"SIGKILL")
          }
        }))
        return status()
      }
      const ctl=new AbortController()
      const beat=setInterval(()=>{
        try{clock.sync("heartbeat","续租",()=>heartbeat(db,token,ms))}
        catch{ctl.abort()}
      },Math.floor(ms/3))
      try{
        const ticket=reserve(db,token)
        if(ticket.state==="FAILED")return status()
        const done=new Set(read().map(r=>r.n))
        const missing=clock.sync("recover","已完成 "+done.size+" 台",()=>
          Array.from({length:300},(_,i)=>i+1).filter(n=>!done.has(n)))
        let count=done.size
        const commit=(item:Reading)=>{
          clock.sync("commit",item.id,()=>tx(db,()=>{
            const t=load(db,id)
            check(t,token)
            db.prepare("INSERT INTO readings VALUES(?,?)").run(item.n,JSON.stringify(item))
          }))
          if(++count===137&&mode==="crash"){
            clock.log("lost",performance.timeOrigin+performance.now(),"已提交 137 台，强杀子进程")
            process.kill(process.pid,"SIGKILL")
          }
        }
        const limit=Math.min(120000,ticket.deadline-Date.now())
        const {rows,draft}=await bounded(async signal=>{
          await clock.measure("scan","缺 "+missing.length+" 台",()=>collect(missing,clock,commit,signal))
          const rows=read()
          const draft=await report(rows,clock,signal,mode,ticket.attempt)
          return {rows,draft}
        },ctl.signal,limit)
        clock.sync("preview","提交报告及摘要",()=>accept(token,rows,draft))
        return status()
      }catch(e){
        ctl.abort()
        const current=load(db,id)
        if(current.state==="CANCELLED")return status()
        if(current.owner!==token.owner||current.until<=Date.now())continue
        const update=clock.sync("retry",e instanceof Error?e.message:"异常",()=>handle(db,token,e))
        if(update.state==="FAILED")throw e
      }finally{clearInterval(beat)}
    }
  }
  return {start,status,work,read,
    approve:(digest:string)=>clock.sync("approve","重算并比对摘要",()=>approve(db,id,digest)),
    cancel:()=>cancel(db,id),close:()=>{out.close();db.close()}}
}
