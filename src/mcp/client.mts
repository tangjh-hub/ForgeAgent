import {Client} from "@modelcontextprotocol/sdk/client/index.js"
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js"
import {fileURLToPath} from "node:url"
export async function remoteSop(arg:string,signal?:AbortSignal){
  signal?.throwIfAborted()
  const client=new Client({name:"forge-agent",version:"1.0.0"})
  const transport=new StdioClientTransport({command:process.execPath,
    args:["--experimental-strip-types",fileURLToPath(new URL("./server.mts",import.meta.url))]})
  const options={signal,timeout:20000}
  try {
    await client.connect(transport,options)
    const list=await client.listTools({},options)
    if(!list.tools.some(t=>t.name==="sop"))throw Error("服务未发布 sop")
    const result=await client.callTool({name:"sop",arguments:{arg}},undefined,options)
    if(!Array.isArray(result.content))throw Error("回包缺少 content")
    const item=result.content[0]
    if(result.isError||item?.type!=="text"||typeof item.text!=="string")throw Error("无有效规程")
    return item.text as string
  } finally {await client.close()}
}
