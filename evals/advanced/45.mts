import assert from "node:assert/strict"
import {assemble} from "../../src/harness/stream.mts"
import {decode} from "../../src/harness/native.mts"
const frame=(parts:object[],finish=false)=>"data: "+JSON.stringify({choices:[{
  delta:{tool_calls:parts},finish_reason:finish?"tool_calls":null
}]})+"\r\n\r\n"
const stream=frame([{index:0,id:"a",function:{name:"sop",arguments:'{"arg":"电'}}])+
  frame([{index:1,id:"b",function:{name:"clock",arguments:'{"arg":""}'}}])+
  frame([{index:0,function:{arguments:'压"}'}}],true)
async function* bytes(s:string){
  for(const n of new TextEncoder().encode(s))yield Uint8Array.of(n)
}
await assert.rejects(assemble(bytes(stream)),/不完整/)
const calls=await assemble(bytes(stream+"data: [DONE]\n\n"))
assert.equal(decode(calls[0]).arg,"电压")
console.log("逐字节输入，两路合并",calls.map(decode))
