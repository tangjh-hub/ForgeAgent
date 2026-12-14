import assert from "node:assert/strict"
import {search} from "../../src/harness/search.mts"
const scope={site:"A",id:"INC-042",grants:["lookup","sop"]}
const result=search("设备资料与告警",scope)
assert.deepEqual(Object.keys(result),["lookup"])
assert.deepEqual(search("不相关",scope),{})
console.log("只给模型看",result)
