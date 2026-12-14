import {compact} from "../harness/compact.mts"
import {search} from "../harness/search.mts"
import {family} from "../harness/family.mts"
import {hooks} from "../harness/hooks.mts"
import {trace} from "../harness/replay.mts"
import {device} from "../dcim/inspection.mts"
import {summarize,cutoff,history,type Reading} from "./evidence.mts"
import type {Clock} from "./timing.mts"

export function validate(rows:Reading[]){
  if(rows.length!==300)throw Error("设备未查全")
  rows.forEach((r,i)=>{
    if(r.n!==i+1||r.id!==device(i+1))throw Error("设备缺失或重复")
    if(JSON.stringify(r.alarms)!==JSON.stringify(history(r.n)))throw Error("告警证据不符")
    if(r.alarms.length&&(!r.sample||!r.maintenance))throw Error("缺少测点或维护证据")
  })
}
export async function report(rows:Reading[],clock:Clock,signal:AbortSignal,
    mode:string,attempt:number){
  clock.sync("coverage","核对 300 台及明细",()=>validate(rows))
  const flagged=rows.filter(r=>summarize(r).review)
  const scope={site:"A",id:"special",grants:["sop"]}
  const bus=hooks(),record=trace()
  bus.use(record.listen)
  const fault=new AbortController()
  const team=family(scope,6,AbortSignal.any([signal,fault.signal]))
  const detail=flagged.map(r=>({...r,...summarize(r)}))
  const stats={total:rows.length,review:detail.length,
    repeated:detail.filter(r=>r.repeat).length,open:detail.filter(r=>r.open).length}
  const goal="A 园区 UPS 告警复核规程"
  const allowed=clock.sync("search",goal,()=>search(goal,scope))
  let sop="",feedback=""
  const draft=await bus.session(async()=>{
    for(let i=0;i<3;i++){
      team.spend()
      const view=clock.sync("context","只传统计与待办",()=>compact({
        goal:JSON.stringify({goal,stats,feedback}),scope:scope.site,allowed,history:[]
      },{evidence:{},unknown:["根因"],pending:["复核"]}))
      // 可复现的离线决策。提前结束场景在首轮漏查规程。
      const action=clock.sync("plan","第 "+(i+1)+" 轮",()=>
        mode==="early"&&i===0?"finish":view.body.tools.some(t=>t.function.name==="sop")?"sop":"stop")
      if(action==="sop" && !sop){
        const query=bus.wrap(async step=>{
          // 故障实验在真实 MCP 调用途中触发取消，避免依赖慢机器。
          const timer=mode==="timeout"&&attempt===1
            ?setTimeout(()=>fault.abort(new DOMException("模拟 MCP 超时","TimeoutError")),10)
            :undefined
          const result=await team.delegate(step.arg).catch(e=>{
            if(fault.signal.aborted)throw fault.signal.reason
            throw e
          }).finally(()=>clearTimeout(timer))
          return result.text
        })
        sop=await clock.measure("mcp","受限子任务 · UPS",()=>query({name:"sop",arg:"UPS"}))
      }
      await bus.fire("verify")
      const valid=clock.sync("verify",sop?"检查 SOP 来源":"缺少规程 → 补查",()=>/^SOP-01 .+/.test(sop))
      if(valid)break
      feedback="缺少 UPS 规程，只补查 sop"
    }
    if(!sop.startsWith("SOP-01 "))throw Error("无有效规程")
    return clock.sync("report","组装可核对的证据",()=>({
      site:"A",windowHours:24,until:new Date(cutoff).toISOString(),
      stats,detail,sop,feedback,conclusion:"根因未确认，需人工复核",attempt
    }))
  })
  return {...draft,events:record.jsonl()}
}
export type Report=Awaited<ReturnType<typeof report>>
