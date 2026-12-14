import assert from "node:assert/strict"
import {reviewChild} from "../../src/harness/child.mts"
const parent={site:"A",id:"INC-042",grants:["lookup","sop"]}
await assert.rejects(reviewChild({...parent,grants:["lookup"]},"UPS"))
const result=await reviewChild(parent,"UPS")
assert.equal(JSON.stringify(result).includes(parent.id),false)
console.log(result)
