import {reviewChild} from "./child.mts"
import type {Scope} from "./policy.mts"
export function family(scope:Scope,limit:number,signal?:AbortSignal){
  if(!Number.isInteger(limit)||limit<1)throw Error("预算无效")
  let left=limit
  function spend(){
    signal?.throwIfAborted()
    if(left<1)throw Error("共享预算耗尽")
    // 先扣再 await。同一 JS 进程内共享本闭包，不跨进程。
    left--
  }
  async function delegate(kind:string){
    spend()
    return reviewChild(scope,kind,signal)
  }
  return {delegate,spend,remaining:()=>left}
}
