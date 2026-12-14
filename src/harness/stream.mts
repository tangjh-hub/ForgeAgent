import {unique} from "./exchange.mts"
import type {Call} from "./native.mts"
// 单个 choice 的 Chat Completions 工具流。分块边界可能落在汉字和 JSON 中间。
export async function assemble(chunks:AsyncIterable<Uint8Array>){
  const text=new TextDecoder("utf-8",{fatal:true})
  const pending=new Map<number,Call>()
  let buffer="",done=false,finished=false,size=0
  for await(const block of chunks){
    size+=block.length
    if(size>1024*1024)throw Error("响应过大")
    buffer+=text.decode(block,{stream:true})
    const frames=buffer.split(/\r?\n\r?\n/)
    buffer=frames.pop()!
    for(const frame of frames){
      const data=frame.split(/\r?\n/).filter(x=>x.startsWith("data:"))
        .map(x=>x.slice(5).trimStart()).join("\n")
      if(!data)continue
      if(done)throw Error("结束后仍有数据")
      if(data==="[DONE]"){done=true;continue}
      const choice=JSON.parse(data).choices?.[0]
      if(!choice) continue
      if(finished || (choice.index??0)!==0)throw Error("意外的候选")
      for(const part of choice.delta?.tool_calls??[]){
        const i=part.index
        if(!Number.isInteger(i)||i<0||i>=32)throw Error("索引非法")
        const c:Call=pending.get(i)??{id:"",type:"function",function:{name:"",arguments:""}}
        if(part.id && c.id && c.id!==part.id)throw Error("ID 改变")
        c.id=part.id||c.id
        c.function.name+=part.function?.name??""
        c.function.arguments+=part.function?.arguments??""
        pending.set(i,c)
      }
      finished=choice.finish_reason==="tool_calls"
    }
  }
  buffer+=text.decode()
  if(!done||!finished||!pending.size||buffer.trim())throw Error("工具流不完整")
  const calls=Array.from({length:pending.size},(_,i)=>pending.get(i)!)
  unique(calls)
  return calls
}
