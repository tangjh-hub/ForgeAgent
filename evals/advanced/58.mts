import assert from "node:assert/strict"
import {remoteSop} from "../../src/mcp/client.mts"
const text=await remoteSop("UPS")
assert.match(text,/SOP-01/)
await assert.rejects(remoteSop("非法输入"))
console.log("MCP stdio 实测",text)
