import {plan,type Evidence,type Step} from "./plan.mts"
export const key=(s:Step)=>s.name+":"+s.arg
export function todo(id:string,known:Evidence){
  return {done:Object.keys(known),pending:plan(id,known)}
}
export function record(id:string,known:Evidence,step:Step,text:string){
  const pending=todo(id,known).pending
  if(!pending.some(s=>key(s)===key(step))||!text.trim())throw Error("结果和待办不匹配")
  return {...known,[key(step)]:text}
}
