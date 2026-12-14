import {run} from "../core/agent.mts"
import {tools} from "../tools/tools.mts"
// 本地教学设备，每台独立查询。异常分布固定，便于验证恢复前后结果。
export function device(n:number) {return "UPS-"+String(n).padStart(3,"0")}
tools.set("inspect",{
  help:"按设备编号巡检",valid:id=>/^UPS-\d{3}$/.test(id),
  execute:id=>id+(Number(id.slice(4))%17===0?" 待复核":" 正常")
})
export async function inspect(n:number, signal?:AbortSignal) {
  const id=device(n)
  let evidence=""
  await run(id,{limit:2,signal,
    model:async ms=>JSON.stringify(ms.length===2?{tool:"inspect",arg:id}:{final:"巡检结束"}),
    before:(name,arg)=>{if(name!=="inspect"||arg!==id)throw Error("范围外")},
    observed:(_,value)=>{evidence=value}
  })
  if (!evidence) throw Error("缺失回包")
  return evidence
}
