import assert from "node:assert/strict"
import {family} from "../../src/harness/family.mts"
const scope={site:"A",id:"INC-042",grants:["sop"]}
const team=family(scope,3)
team.spend()
const results=await Promise.allSettled(["UPS","温度","UPS"].map(k=>team.delegate(k)))
assert.deepEqual(results.map(r=>r.status),["fulfilled","fulfilled","rejected"])
await assert.rejects(family(scope,1,AbortSignal.abort()).delegate("UPS"),{name:"AbortError"})
console.log(results.map(r=>r.status),team.remaining())
