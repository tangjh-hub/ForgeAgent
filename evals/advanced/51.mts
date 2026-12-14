import assert from "node:assert/strict"
import {plan} from "../../src/harness/plan.mts"
assert.deepEqual(plan("INC-999",{"lookup:INC-999":"未登记"}),[])
for(const text of ["UPS-A01","温度过高","未登记"])
  console.log(text,plan("INC-042",{"lookup:INC-042":text}))
