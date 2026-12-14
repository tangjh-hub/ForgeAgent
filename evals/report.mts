import {writeFileSync,mkdirSync} from "node:fs"
import {analyze} from "../src/harness/analyze.mts"
import {metrics} from "../src/harness/metrics.mts"
import {score} from "../src/harness/score.mts"
import type {Step} from "../src/harness/plan.mts"
const lookup={name:"lookup",arg:"INC-042"}
const sop={name:"sop",arg:"UPS"}
const cases=[
  {id:"INC-042",expected:[lookup,sop],answer:true},
  {id:"INC-999",expected:[{name:"lookup",arg:"INC-999"}],answer:false}
]
const rows:{expected:Step,actual?:Step}[]=[]
const details=[]
for(const item of cases){
  const start=performance.now()
  const a=await analyze({id:item.id,site:"A",grants:["lookup","sop"]})
  const elapsed=Math.round(performance.now()-start)
  item.expected.forEach((expected,i)=>rows.push({expected,actual:a.calls[i]}))
  const pass=a.result.ok===item.answer && a.calls.length===item.expected.length &&
    item.expected.every((v,i)=>v.name===a.calls[i].name&&v.arg===a.calls[i].arg) &&
    (item.answer?a.result.report?.includes("SOP-01"):a.result.reason==="未登记，停止")
  details.push({id:item.id,elapsed,pass,feedback:a.feedback,events:a.trace.split("\n").map(s=>JSON.parse(s))})
}
const report={mode:"本地固定策略 + MCP stdio，未调用付费模型",details,
  passRate:details.filter(d=>d.pass).length/details.length,toolScores:score(rows),
  latency:metrics(details.map(d=>d.elapsed))}
mkdirSync(".forge",{recursive:true})
writeFileSync(".forge/evaluation.json",JSON.stringify(report,null,2))
console.log(report)
if(report.passRate!==1)process.exitCode=1
