import assert from "node:assert/strict"
import {build} from "../../src/harness/view.mts"
const v=build({goal:"核对告警",scope:"INC-042",allowed:{lookup:"查单"},history:[]})
assert.equal(v.tools.length,1)
assert.equal(v.messages[0].role,"system")
console.log(v.messages,v.tools.map(t=>t.function.name))
