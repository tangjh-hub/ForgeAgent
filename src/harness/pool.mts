import {unique,type Result} from "./exchange.mts"
import {decode,type Call} from "./native.mts"
export type Job=ReturnType<typeof decode>
export type Rule={key:string,write:boolean}
// 同一个调度器的不同批次共享锁；按资源互斥，多个读者可同时进入。
export function pool(limit=3){
  if(!Number.isInteger(limit)||limit<1)throw Error("并发数无效")
  const locks=new Map<string,{count:number,write:boolean}>()
  const waiting:Array<()=>boolean>=[]
  let active=0
  function pump(){
    for(let i=0;i<waiting.length && active<limit;){
      if(waiting[i]())waiting.splice(i,1)
      else i++
    }
  }
  return async function schedule(calls:Call[],rule:(j:Job)=>Rule,
      execute:(j:Job)=>Promise<string>,signal?:AbortSignal){
    unique(calls)
    const jobs=calls.map(c=>{const job=decode(c);return {job,...rule(job)}})
    const pending=jobs.map(({job,key,write})=>new Promise<Result>((resolve,reject)=>{
      waiting.push(()=>{
        if(signal?.aborted){reject(signal.reason);return true}
        const owner=locks.get(key)
        if(owner && (owner.write || write))return false
        locks.set(key,{count:(owner?.count??0)+1,write})
        active++
        Promise.resolve().then(()=>{signal?.throwIfAborted();return execute(job)})
          .then(text=>resolve({id:job.id,text}),reject).finally(()=>{
            active--
            if(--locks.get(key)!.count===0)locks.delete(key)
            pump()
          })
        return true
      })
    }))
    pump()
    return Promise.allSettled(pending)
  }
}
