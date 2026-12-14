import assert from "node:assert/strict"
import {createServer} from "node:http"
import {once} from "node:events"
import {request,schema,proposal,complete,decode} from "../../src/harness/native.mts"
const server=createServer(async(req,res)=>{
  let raw=""
  req.setEncoding("utf8")
  for await (const piece of req) raw+=piece
  const body=JSON.parse(raw)
  if(body.tools[0].function.name!=="lookup"){res.writeHead(400).end();return}
  const msg={role:"assistant",content:null,tool_calls:[proposal("a","lookup","INC-042")]}
  res.end(JSON.stringify({choices:[{message:msg}]}))
})
server.listen(0,"127.0.0.1")
await once(server,"listening")
try{
  const addr=server.address()
  if(!addr || typeof addr==="string")throw Error("端口异常")
  const body=request("local",[{role:"user",content:"查 INC-042"}],[schema("lookup","查单")])
  const msg=await complete("http://127.0.0.1:"+addr.port,body)
  const call=decode(msg.tool_calls![0])
  assert.equal(call.arg,"INC-042")
  console.log("本地 HTTP 收到动作",call)
}finally{server.close()}
