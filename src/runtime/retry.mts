import {tx,load,save,type DB} from "../storage/sqlite.mts"
import {release,guard} from "./lease.mts"
import type {Task} from "./task.mts"
export class Transient extends Error {}
// 发请求前持久化消费。进程崩溃不会把已经消耗的配额退回。
export function reserve(db:DB,token:Task) {
  return tx(db,()=>{
    const t=load(db,token.id)
    guard(t,token)
    if (!t.allowed || t.deadline<=Date.now() || t.budget<=0 || t.attempt>=4) {
      release(t)
      return save(db,t,"FAILED","权限、时限或预算不足")
    }
    t.budget--
    t.attempt++
    return save(db,t,"RUNNING","发起设备 "+(t.cursor+1))
  })
}
export function handle(db:DB,token:Task,error:unknown) {
  return tx(db,()=>{
    const t=load(db,token.id)
    guard(t,token)
    release(t)
    const retry=error instanceof Transient || (error instanceof Error && error.name==="TimeoutError")
    if (!retry || t.attempt>=4 || !t.budget || Date.now()>=t.deadline)
      return save(db,t,"FAILED","永久失败或达到上限")
    t.due=Date.now()+Math.floor(100*2**(t.attempt-1)*(1+Math.random()))
    return save(db,t,"RETRY","延迟重试")
  })
}
export async function bounded<T>(fn:(s:AbortSignal)=>Promise<T>,parent:AbortSignal,ms:number) {
  const signal=AbortSignal.any([parent,AbortSignal.timeout(Math.max(1,ms))])
  signal.throwIfAborted()
  let rejectAbort:()=>void
  const stop=new Promise<never>((_,reject)=>{
    rejectAbort=()=>reject(signal.reason)
    signal.addEventListener("abort",rejectAbort,{once:true})
  })
  try {return await Promise.race([fn(signal),stop])}
  finally {signal.removeEventListener("abort",rejectAbort!)}
}
