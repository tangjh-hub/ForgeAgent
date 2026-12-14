import assert from "node:assert/strict"
import {repair} from "../../src/harness/repair.mts"
import {tools} from "../../src/tools/tools.mts"
const execute=async(s:{name:string,arg:string})=>tools.get(s.name)!.execute(s.arg)
await assert.rejects(repair("INC-042",execute,1),/预算/)
const r=await repair("INC-042",execute)
assert.deepEqual(r.feedback,["缺规程"])
assert.ok(r.check.ok)
console.log(r.feedback,r.check.report)
