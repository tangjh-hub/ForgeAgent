import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {spawnSync} from "node:child_process"
import {fileURLToPath} from "node:url"
import assert from "node:assert/strict"
import {lab,modes} from "../src/lab/workflow.mts"
import {validate} from "../src/lab/report.mts"
import {now,type Span} from "../src/lab/timing.mts"
import {tickets} from "../src/runtime/idempotency.mts"
const root=mkdtempSync(join(tmpdir(),"forge-lab-"))
const samples=[]
try{
  for(const mode of modes){
    const dir=join(root,mode)
    const app=lab(dir,mode)
    const start=now()
    const states:object[]=[]
    function checkpoint(label:string){
      const {state,done,orders,epoch,receipt}=app.status()
      states.push({label,state,done,orders,epoch,receipt,at:now()-start})
    }
    function run(cmd:string,kill=false){
      const path=fileURLToPath(new URL("../src/lab/cli.mts",import.meta.url))
      const r=spawnSync(process.execPath,["--experimental-strip-types",path,cmd],
        {env:{...process.env,FORGE_LAB_DIR:dir,FORGE_LAB_TEST:mode},encoding:"utf8",timeout:90000})
      assert.ok(kill?r.signal==="SIGKILL":r.status===0,r.stderr+" "+r.error)
    }
    try {
      app.start()
      checkpoint("已入队")
      run("work",mode==="crash")
      if(mode==="crash"){
        checkpoint("强杀后")
        assert.equal(app.status().done,137)
        run("work")
      }
      const draft=app.status()
      assert.equal(draft.orders,0)
      checkpoint(mode==="denied"?"拒绝领取":"待批准")
      if(mode==="denied"){
        assert.equal(draft.state,"FAILED")
        assert.equal(draft.done,0)
      }else{
        assert.equal(draft.state,"WAITING")
        assert.deepEqual(draft.report!.stats,{total:300,review:17,repeated:8,open:5})
        assert.match(draft.report!.sop,/SOP-01/)
        assert.equal(Boolean(draft.report!.feedback),mode==="early")
        assert.equal(draft.report!.attempt,["timeout","crash"].includes(mode)?2:1)
        const rows=app.read()
        validate(rows)
        assert.throws(()=>validate(rows.slice(1)))
        assert.throws(()=>validate([rows[1],...rows.slice(1)]))
        assert.throws(()=>app.approve("过期摘要"))
        if(mode==="waiting"){
          run("work")
          assert.deepEqual(app.status(),draft)
          checkpoint("重启仍等待")
        }else{
          // 仅在隔离的测试库，使用测试操作者批准刚核过的摘要。
          app.approve(draft.digest)
          checkpoint("已批准")
          run("work",mode==="receipt")
          if(mode==="receipt"){
            checkpoint("工单已写，未收到回执")
            assert.equal(app.status().state,"ISSUING")
            assert.equal(app.status().orders,1)
            assert.equal(app.status().receipt,"")
            run("work")
          }
          checkpoint("对账完成")
          const final=app.status()
          assert.equal(final.state,"DONE")
          assert.equal(final.orders,1)
          assert.equal(final.receipt,"inspection/A-UPS-24h/v1")
          const out=tickets(join(dir,"tickets.db"))
          const order=JSON.parse(String(out.prepare("SELECT body FROM orders").get()!.body))
          out.close()
          assert.equal(order.digest,draft.digest)
          assert.deepEqual(JSON.parse(order.attachment),draft.report)
          assert.throws(()=>app.approve(draft.digest))
        }
      }
      const end=now()
      const spans:Span[]=readFileSync(join(dir,"trace.jsonl"),"utf8").trim().split("\n").map(line=>JSON.parse(line))
      assert.equal(new Set(spans.filter(x=>x.name==="commit").map(x=>x.detail)).size,draft.done)
      assert.equal(spans.filter(x=>x.name==="commit").length,draft.done)
      if(mode==="crash")assert.ok(spans.some(x=>x.name==="scan"&&x.detail==="缺 163 台"))
      if(mode==="timeout")assert.equal(spans.filter(x=>x.name==="mcp").length,2)
      if(mode==="denied")assert.ok(!spans.some(x=>x.name==="alarm"))
      const normalized=spans.map(x=>({...x,start:x.start-start,end:x.end-start})).sort((a,b)=>a.start-b.start)
      samples.push({mode,states,duration:end-start,spans:normalized,report:draft.report})
      console.log(mode,app.status().state,"完成",draft.done,"台，工单",app.status().orders)
    } finally {app.close()}
  }
  const cancel=lab(join(root,"cancel"))
  cancel.start()
  cancel.cancel()
  assert.equal((await cancel.work()).state,"CANCELLED")
  cancel.close()
  if(process.env.FORGE_LAB_EXPORT)writeFileSync(process.env.FORGE_LAB_EXPORT,JSON.stringify(samples))
}finally{rmSync(root,{recursive:true,force:true})}
