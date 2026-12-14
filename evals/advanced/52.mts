import assert from "node:assert/strict"
import {record,todo} from "../../src/harness/todo.mts"
const id="INC-042"
const next=record(id,{},todo(id,{}).pending[0],"UPS-A01")
assert.throws(()=>record(id,next,{name:"lookup",arg:id},"重复"))
assert.equal(todo(id,next).pending[0].name,"sop")
console.log(todo(id,next))
