import {createHash} from "node:crypto"
import {run} from "../core/agent.mts"
import {review} from "./review.mts"
import {save} from "../security/approval.mts"
import type {Options} from "../core/events.mts"

export async function handoff(id:string,opts:Options={},approval?:string) {
  if (!/^INC-\d{3}$/.test(id)) throw Error("编号格式错误")
  // 空串表示尚未成功执行查询，和已执行但未登记是两个状态。
  let evidence = ""
  await run(id,{
    ...opts, task:"handoff",
    before(name,arg) {
      if (name!=="lookup" || arg!==id) throw Error("仅允许查本单")
      opts.before?.(name,arg)
    },
    observed(name,value) {
      if (name==="lookup") evidence = value
    }
  })
  opts.signal?.throwIfAborted()
  if (!evidence) throw Error("未查到证据，拒绝生成")
  if (evidence==="未登记") return {status:"未登记",report:"",digest:""}
  // 只有登记记录存在才允许委派复核。规程给出待办，不能反推根因。
  const sop = await review(evidence,opts)
  if (!sop.startsWith("SOP-")) throw Error("缺少复核规程")
  const report = [
    "交接报告 "+id, "设备与时间线："+evidence,
    "当前状态：待现场复核","待核实："+sop
  ].join("\n")
  // 摘要覆盖整份预览，二次运行若内容变化，旧批准不会生效。
  const digest = createHash("sha256").update(report).digest("hex")
  opts.signal?.throwIfAborted()
  // 能否落盘由宿主决定，返回的状态直接来自文件操作。
  const status = save(id,report,approval===digest)
  return {status,report,digest}
}
