import {tx,save,load,type DB} from "../storage/sqlite.mts"
import {release} from "./lease.mts"
import {summary} from "./idempotency.mts"
export function approve(db:DB,id:string,digest:string) {
  return tx(db,()=>{
    const t=load(db,id)
    if(t.state!=="WAITING" || !t.allowed || Date.now()>=t.deadline)
      throw Error("任务不能批准")
    if(!digest || digest!==t.digest || digest!==summary(db,t).digest)
      throw Error("批准摘要不匹配")
    // 在任何外部写入之前，先提交可恢复的意图和队列项。
    return save(db,t,"ISSUING","操作者批准")
  })
}
export function cancel(db:DB,id:string) {
  return tx(db,()=>{
    const t=load(db,id)
    if(t.state==="ISSUING") throw Error("已提交写入意图，请先对账")
    release(t)
    return save(db,t,"CANCELLED","操作者取消")
  })
}
