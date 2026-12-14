import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js"
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js"
import {z} from "zod/v4"
import {retrieve} from "../tools/rag.mts"
// stdout 只传协议消息。这里复用第 24 讲的规程库。
const server=new McpServer({name:"forge-sop",version:"1.0.0"})
server.registerTool("sop",{
  description:"查本地复核规程",
  inputSchema:{arg:z.enum(["UPS","温度"])}
},async({arg})=>({content:[{type:"text",text:retrieve(arg)}]}))
await server.connect(new StdioServerTransport())
