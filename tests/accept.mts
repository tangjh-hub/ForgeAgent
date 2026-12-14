import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import assert from "node:assert/strict"
import {handoff} from "../src/dcim/handoff.mts"
// 验收公开的模块目录，防止交付包遗漏未走到的分支。
for (const file of [
  "../evals/approve.mts",
  "../evals/batch.mts",
  "../evals/eval.mts",
  "../evals/inspect.mts",
  "../evals/probe.mts",
  "../evals/window.mts",
  "../package.json",
  "../src/context/context.mts",
  "../src/core/agent.mts",
  "../src/core/events.mts",
  "../src/dcim/handoff.mts",
  "../src/dcim/review.mts",
  "../src/dcim/shift.mts",
  "../src/extensions/extensions.mts",
  "../src/main.mts",
  "../src/mcp/bridge.mts",
  "../src/memory/memory.mts",
  "../src/models/model.mts",
  "../src/observability/trace.mts",
  "../src/security/approval.mts",
  "../src/security/identity.mts",
  "../src/server/serve.mts",
  "../src/server/server.mts",
  "../src/session/session.mts",
  "../src/skills/handoff.txt",
  "../src/skills/skills.mts",
  "../src/tools/rag.mts",
  "../src/tools/tools.mts",
  "../tests/accept.mts",
  "../tests/http-test.mts"
]) assert.ok(existsSync(new URL(file,import.meta.url)),file)
const cwd = process.cwd()
// 让所有真实写入都发生在本次测试的独立目录内。
const dir = mkdtempSync(join(tmpdir(),"forge-test-"))
try {
  process.chdir(dir)
  const missing = await handoff("INC-999")
  assert.equal(missing.status,"未登记")
  assert.equal(missing.report,"")
  const draft = await handoff("INC-042")
  assert.match(draft.report,/根因未确认/)
  assert.match(draft.report,/SOP-01/)
  assert.equal(draft.status,"只读，未保存")
  assert.equal((await handoff("INC-042",{},"wrong")).status,"只读，未保存")
  // 注入一条看似成功却没有查询证据的回复，测试宿主能否拒绝。
  const fake = async ()=>'{"final":"已经保存"}'
  await assert.rejects(handoff("INC-042",{model:fake}),/未查到证据/)
  let executed = false
  const cross = async ()=>'{"tool":"lookup","arg":"INC-999"}'
  await assert.rejects(handoff("INC-042",{model:cross,limit:1,emit:e=>{ if (e.phase==="tool") executed=true }}),/上限/)
  assert.equal(executed,false)
  assert.deepEqual(readdirSync("."),[])
  // 用函数包住调用，后面两次 await 会真的尝试写入两次。
  const write = ()=>handoff("INC-042",{},draft.digest)
  assert.equal((await write()).status,"已保存")
  assert.equal((await write()).status,"文件已存在，未覆盖")
  assert.equal(readFileSync("INC-042.txt","utf8"),draft.report)
  console.log("验收通过 · 未登记 / 只读 / 错误批准 / 虚假完成 / 跨单 / 写入与防覆盖")
} finally {
  process.chdir(cwd)
  rmSync(dir,{recursive:true,force:true})
}
