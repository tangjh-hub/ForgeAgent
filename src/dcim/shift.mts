import {handoff} from "./handoff.mts"
import {trace} from "../observability/trace.mts"
const id = process.argv.slice(2).find(v=>!v.startsWith("--")) ?? "INC-042"
const result = await handoff(id,{emit:trace(console.log)},process.env.APPROVE)
console.log(result.report,result.status)
if (result.report && result.status==="只读，未保存")
  console.log("核对后运行 APPROVE="+result.digest+" node --experimental-strip-types src/dcim/shift.mts "+id)
