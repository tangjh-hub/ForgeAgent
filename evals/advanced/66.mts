import assert from "node:assert/strict"
import {analyze} from "../../src/harness/analyze.mts"
import {proposal} from "../../src/harness/native.mts"
import {replay} from "../../src/harness/replay.mts"
import {open} from "../../src/storage/sqlite.mts"
const scope={site:"A",id:"INC-042",grants:["lookup","sop"]}
const db=open(":memory:")
const resume={db,user:"demo",revision:"fixture-1",restore:false}
const a=await analyze(scope,{resume})
assert.match(a.result.report!,/SOP-01/)
assert.deepEqual(a.feedback,["缺规程"])
assert.equal((await analyze(scope,{resume:{...resume,restore:true}})).calls.length,0)
const missing=await analyze({...scope,id:"INC-999"})
assert.equal(missing.calls.length,1)
assert.equal(missing.result.ok,false)
await assert.rejects(analyze(scope,{limit:1}),/预算/)
await assert.rejects(analyze(scope,{decide:async()=>({role:"assistant",content:null,
  tool_calls:[proposal("x","lookup","INC-999")]})}),/范围/)
await assert.rejects(analyze(scope,{decide:async()=>({role:"assistant",content:"假完成"})}),/轮数/)
await assert.rejects(analyze({...scope,grants:["lookup"]}),/范围/)
console.log(replay(a.trace),a.result.report)
db.close()
