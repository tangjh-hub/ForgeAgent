import {issue,summary} from "./idempotency.mts"
import {bounded,reserve,handle} from "./retry.mts"
import {setTimeout as pause} from "node:timers/promises"
import {tx,load,save,type DB} from "../storage/sqlite.mts"
import {claim} from "./scheduler.mts"
import {heartbeat,release,guard} from "./lease.mts"
import {checkpoint} from "./checkpoint.mts"
import {inspect} from "../dcim/inspection.mts"
import type {Task} from "./task.mts"
export type Hooks = {
  out?:DB
  afterWrite?:()=>void
  timeout?:number
  lease?:number
  query?:typeof inspect
  committed?:(task:Task)=>void
}
export async function work(db:DB,h:Hooks={}) {
  const ms=h.lease??5000
  const token=claim(db,ms)
  if (!token) return
  const controller=new AbortController()
  const timer=setInterval(()=>{
    try {heartbeat(db,token,ms)}
    catch {controller.abort()}
  },Math.floor(ms/3))
  try {
    if(token.state==="ISSUING") {
      if (!h.out) throw Error("缺少工单库")
      return issue(db,h.out,token,h.afterWrite)
    }
    for(let n=token.cursor+1;n<=token.total;n++) {
      controller.signal.throwIfAborted()
      const ticket=reserve(db,token)
      if (ticket.state==="FAILED") return ticket
      let value:string
      try {
        value=await bounded(s=>(h.query??inspect)(n,s),controller.signal,
          Math.min(h.timeout??30000,ticket.deadline-Date.now()))
      } catch(e) {return handle(db,token,e)}
      const current=checkpoint(db,token,n,value)
      h.committed?.(current)
      await pause(0)
    }
    return tx(db,()=>{
      const t=load(db,token.id)
      guard(t,token)
      release(t)
      t.digest=summary(db,t).digest
      return save(db,t,"WAITING","等待批准")
    })
  } catch(e) {
    if (e instanceof Error && e.message==="租约失效") return
    throw e
  } finally {clearInterval(timer)}
}
// 常驻模式等待新任务。一次模式在队列排空或只剩待审批任务时退出。
export async function drain(db:DB,h:Hooks={},watch=false) {
  do {
    const result=await work(db,h)
    if (result) continue
    const row=db.prepare("SELECT min(due) AS wake FROM queue").get()!
    if (row.wake===null && !watch) return
    await pause(Math.min(500,Math.max(20,Number(row.wake??Date.now()+500)-Date.now())))
  } while(true)
}
