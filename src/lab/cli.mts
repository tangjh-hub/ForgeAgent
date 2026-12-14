import {lab,modes} from "./workflow.mts"
import {join} from "node:path"
import {writeFileSync} from "node:fs"
const [cmd,digest]=process.argv.slice(2)
const dir=process.env.FORGE_LAB_DIR??".forge/special"
const mode=process.env.FORGE_LAB_TEST??"normal"
if(!modes.includes(mode)||!["start","work","status","approve","cancel"].includes(cmd))
  throw Error("用法 npm run lab -- start / work / status / approve 摘要 / cancel")
const app=lab(dir,mode)
try{
  if(cmd==="start")app.start()
  if(cmd==="cancel")app.cancel()
  if(cmd==="approve")app.approve(digest)
  const view=["start","work","approve"].includes(cmd)?await app.work():app.status()
  if(view.report)writeFileSync(join(dir,"report.json"),JSON.stringify(view.report,null,2))
  console.log(view.state,"设备",view.done,"工单",view.orders)
  if(view.report)console.log(view.report.stats,view.report.sop,join(dir,"report.json"))
  if(view.state==="WAITING")console.log("核对报告后执行 npm run lab -- approve "+view.digest)
  if(view.receipt)console.log("回执",view.receipt)
}finally{app.close()}
