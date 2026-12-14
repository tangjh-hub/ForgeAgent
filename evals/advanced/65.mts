import assert from "node:assert/strict"
import {metrics} from "../../src/harness/metrics.mts"
const times=[40,12,19,11,800]
const report=metrics(times)
assert.equal(report.p95Ms,800)
assert.equal(report.cost,null)
assert.equal(metrics(times,{input:1000,output:500},{input:1,output:2}).cost,.002)
console.log("示例延迟，真实账单未知",report)
