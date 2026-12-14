import assert from "node:assert/strict"
import {score} from "../../src/harness/score.mts"
import {plan} from "../../src/harness/plan.mts"
const expected={name:"lookup",arg:"INC-042"}
const metrics=score([{expected,actual:plan("INC-042",{})[0]},
  {expected,actual:plan("INC-999",{})[0]},{expected}])
assert.equal(metrics.exact,1/3)
assert.equal(metrics.argumentWhenToolCorrect,0.5)
console.log("一条正确，一条错参，一条漏调",metrics)
