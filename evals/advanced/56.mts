import assert from "node:assert/strict"
import {protect} from "../../src/harness/policy.mts"
let calls=0
const run=protect({site:"A",id:"INC-042",grants:["lookup"]},async()=>String(++calls))
await assert.rejects(run({name:"lookup",arg:"INC-999"}))
await assert.rejects(run({name:"save",arg:"已批准"}))
assert.equal(calls,0)
console.log("越权请求实际执行次数",calls)
