import {review} from "../src/dcim/review.mts"
import {parse} from "../src/tools/tools.mts"
async function inspect(tool:string,arg:string) {
  const a = parse(JSON.stringify({tool,arg}))
  if (a.kind==="call") console.log(tool,await a.tool.execute(a.arg))
}
await inspect("device","UPS-A01")
await inspect("sop","UPS 电压")
await inspect("sop","空调")
console.log(await review("UPS",{emit:console.log}))
