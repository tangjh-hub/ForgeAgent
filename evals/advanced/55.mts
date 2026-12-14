import assert from "node:assert/strict"
import {hooks} from "../../src/harness/hooks.mts"
const h=hooks(),log:string[]=[]
let entered=false
h.use(async phase=>{log.push(phase);if(phase==="before")throw Error("拒绝")})
await assert.rejects(h.session(()=>h.wrap(async()=>{entered=true;return ""})({name:"x",arg:""})))
assert.equal(entered,false)
assert.deepEqual(log,["start","before","failure","end"])
console.log(log)
