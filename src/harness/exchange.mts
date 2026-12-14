import {decode,type Call,type Message} from "./native.mts"
export type Result={id:string,text:string}
export function unique(calls:Call[]){
  const ids=new Set<string>()
  for(const call of calls){
    const {id}=decode(call)
    if(ids.has(id))throw Error("重复调用 ID")
    ids.add(id)
  }
}
// 先把整轮配齐，再一次性提交到历史，半轮消息不会被送进下一次请求。
export function exchange(calls:Call[],results:Result[]):Message[]{
  unique(calls)
  const byId=new Map(results.map(r=>[r.id,r.text]))
  if(!calls.length || calls.length!==results.length || byId.size!==calls.length)
    throw Error("结果数量不对")
  const messages:Message[]=[{role:"assistant",content:null,tool_calls:calls}]
  for(const call of calls){
    const content=byId.get(call.id)
    if(typeof content!=="string")throw Error("缺少回包 "+call.id)
    messages.push({role:"tool",tool_call_id:call.id,content})
  }
  return messages
}
