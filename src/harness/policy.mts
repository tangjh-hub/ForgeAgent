import type {Step} from "./plan.mts"
import type {Execute} from "./repair.mts"
export type Scope={site:string,id:string,grants:string[]}
// 由宿主传入可信范围。本课数据只属于教学站点 A，未识别的动作一律拒绝。
export function allowed(scope:Scope,s:Step){
  if(scope.site!=="A"||!scope.grants.includes(s.name))return false
  switch(s.name){
    case "lookup":return /^INC-\d{3}$/.test(scope.id)&&s.arg===scope.id
    case "sop":return ["UPS","温度"].includes(s.arg)
    case "device":return scope.id==="INC-042"&&s.arg==="UPS-A01"
    default:return false
  }
}
export function protect(scope:Scope,execute:Execute):Execute{
  return async input=>{
    const step=Object.freeze({...input})
    if(!allowed(scope,step))throw Error("拒绝执行 "+step.name)
    return execute(step)
  }
}
