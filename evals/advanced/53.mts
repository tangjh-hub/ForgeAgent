import assert from "node:assert/strict"
import {verify} from "../../src/harness/verify.mts"
const k={"lookup:INC-042":"UPS-A01，根因未确认"}
assert.equal(verify("INC-042",k).ok,false)
assert.equal(verify("INC-042",{...k,"sop:UPS":"听说"}).ok,false)
console.log(verify("INC-042",k),verify("INC-042",{...k,"sop:UPS":"SOP-01 复核"}))
