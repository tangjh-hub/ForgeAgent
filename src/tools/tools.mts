import {retrieve} from "./rag.mts"
import {remote} from "../mcp/bridge.mts"
export const records = new Map([["INC-042","UPS-A01，14:20 输入电压告警，14:23 恢复，根因未确认"]])
function lookup(id:string) {
  return records.get(id) ?? "未登记"
}

export type Tool = {help:string, valid:(s:string)=>boolean, execute:(arg:string)=>string|Promise<string>}
export const tools = new Map<string,Tool>([
  ["lookup",{help:"按故障编号查记录",valid:s=>/^INC-\d{3}$/.test(s),execute:lookup}],
  ["device",{help:"设备资料",valid:s=>s==="UPS-A01",execute:remote(async packet=>{
    const {id} = packet as {id:number}
    return {id,result:{content:[{type:"text",text:"UPS-A01 / 教学站点"}]}}
  })}],
  ["sop",{help:"检索复核规程",valid:s=>s.length>0 && s.length<=80,execute:retrieve}],
  ["clock",{help:"读取当前 UTC 时间",valid:()=>true,execute:()=>new Date().toISOString()}]
])
export function catalog() {
  return [...tools].map(([name,t])=>name+" "+t.help).join("\n")
}

export function parse(raw:string) {
  // JSON 语法正确不代表业务形状正确，接下来还要检查字段和参数。
  const x = JSON.parse(raw)
  if (!x || typeof x!=="object" || Array.isArray(x)) throw Error("需要对象")
  if (typeof x.final==="string" && x.final.trim() && Object.keys(x).length===1)
    return {kind:"done" as const,text:x.final as string}
  if (typeof x.tool!=="string" || typeof x.arg!=="string" || Object.keys(x).length!==2)
    throw Error("动作格式错误")
  const tool = tools.get(x.tool)
  if (!tool || !tool.valid(x.arg)) throw Error("工具或参数不合法")
  return {kind:"call" as const,tool,name:x.tool as string,arg:x.arg as string}
}
