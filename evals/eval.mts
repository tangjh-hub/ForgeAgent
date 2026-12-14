import assert from "node:assert/strict"
import {run} from "../src/core/agent.mts"
import {save} from "../src/security/approval.mts"
const phases:string[] = []
const answer = await run("INC-042",{emit:e=>phases.push(e.phase)})
assert.match(answer,/根因未确认/)
assert.deepEqual(phases,["request","tool","request","finish"])
assert.equal(await run("INC-999"),"未登记")
assert.equal(save("INC-042","草稿"),"只读，未保存")
await assert.rejects(run("INC-042",{limit:1}),/上限/)
await assert.rejects(run("INC-042",{signal:AbortSignal.abort()}),{name:"AbortError"})
console.log("通过 6 项断言 · 离线模型")
