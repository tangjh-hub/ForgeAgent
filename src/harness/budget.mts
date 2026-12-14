import {build,type Input} from "./view.mts"
export type Count=(text:string)=>number
// 课堂用 UTF-8 字节估算，不冒充服务商账单。生产接入时传入对应计数器。
export const estimate:Count=s=>Buffer.byteLength(s)
export function fit(input:Input,window:number,reserve:number,count:Count=estimate){
  if(!Number.isSafeInteger(window)||!Number.isSafeInteger(reserve)||reserve<1||reserve>=window)
    throw Error("预算无效")
  for(let drop=0;drop<=input.history.length;drop++){
    const body=build({...input,history:input.history.slice(drop)})
    const used=count(JSON.stringify(body))
    if(used+reserve<=window)return {body,used,drop}
    if(drop+1>=input.history.length)break
  }
  throw Error("连当前轮也装不下")
}
