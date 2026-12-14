import {plan,type Evidence,type Step} from "./plan.mts"
import {record} from "./todo.mts"
import {verify} from "./verify.mts"
export type Execute=(s:Step)=>Promise<string>
// 首次提议可提前结束。只有验证器给出具体补救动作，才进入下一轮。
export async function repair(id:string,execute:Execute,max=3,initial:Evidence={}){
  let known={...initial}
  const feedback:string[]=[]
  for(let i=0;i<max;i++){
    const next=plan(id,known,false)[0]??verify(id,known).next
    if(!next)return {known,feedback,check:verify(id,known)}
    known=record(id,known,next,await execute(next))
    const check=verify(id,known)
    if(check.ok||!check.next)return {known,feedback,check}
    feedback.push(check.reason)
  }
  throw Error("纠偏预算耗尽")
}
