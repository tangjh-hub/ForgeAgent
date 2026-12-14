import type {Evidence} from "./plan.mts"
import {todo} from "./todo.mts"
export function verify(id:string,known:Evidence){
  const record=known["lookup:"+id]
  if(!record)return {ok:false,reason:"缺本单证据"}
  if(record==="未登记")return {ok:false,reason:"未登记，停止"}
  const pending=todo(id,known).pending
  if(pending.length)return {ok:false,reason:"缺规程",next:pending[0]}
  const kind=record.split(/[-，]/)[0].startsWith("UPS")?"UPS":"温度"
  const sop=known["sop:"+kind]
  if(!/^SOP-\d+ /.test(sop??""))return {ok:false,reason:"规程无来源"}
  return {ok:true,reason:"已核对",report:[id,record,"待复核 "+sop].join("\n")}
}
