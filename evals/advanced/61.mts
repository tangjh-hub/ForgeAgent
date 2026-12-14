import assert from "node:assert/strict"
import {open} from "../../src/storage/sqlite.mts"
import {memory} from "../../src/harness/memory.mts"
const db=open(":memory:")
const scope={site:"A",id:"INC-042",grants:[]}
const a=memory(db,"甲",scope)
a.short.push("临时");a.prefer("时间线");a.saveTask("待查")
const b=memory(db,"甲",{...scope,id:"INC-999"})
assert.equal(b.style(),"时间线")
assert.equal(b.task(),undefined)
assert.equal(memory(db,"乙",scope).style(),undefined)
console.log("同人换单",b.style(),b.task(),b.short)
db.close()
