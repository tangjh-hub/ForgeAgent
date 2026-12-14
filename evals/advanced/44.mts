import assert from "node:assert/strict"
import {exchange} from "../../src/harness/exchange.mts"
import {proposal} from "../../src/harness/native.mts"
const calls=[proposal("A","lookup","INC-042"),proposal("B","sop","UPS")]
const results=[{id:"B",text:"规程"},{id:"A",text:"告警"}]
const turn=exchange(calls,results)
assert.equal(turn[1].content,"告警")
assert.throws(()=>exchange(calls,results.slice(1)))
assert.throws(()=>exchange([calls[0],calls[0]],results))
console.log("回包 B、A → 历史",turn.slice(1))
