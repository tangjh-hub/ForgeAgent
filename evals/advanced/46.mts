import assert from "node:assert/strict"
import {pool} from "../../src/harness/pool.mts"
import {proposal} from "../../src/harness/native.mts"
import {setTimeout as wait} from "node:timers/promises"
let active=0,peak=0,writing=false
const out=await pool(2)(["a","a","b"].map((k,i)=>proposal(String(i),"update",k)),
  j=>({key:j.arg,write:true}),async j=>{
    if(j.arg==="a"){assert.ok(!writing);writing=true}
    peak=Math.max(peak,++active)
    await wait(10)
    if(j.arg==="a")writing=false
    active--
    return j.id
  })
assert.equal(peak,2)
assert.ok(out.every(r=>r.status==="fulfilled"))
console.log("并发峰值",peak,"同设备写入无重叠")
