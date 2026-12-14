import assert from "node:assert/strict"
import {stable} from "../../src/harness/prefix.mts"
const a={goal:"查单",scope:"甲站",history:[],allowed:{sop:"规程",lookup:"查询"}}
const b={...a,goal:"追问",allowed:{lookup:"查询",sop:"规程"}}
assert.equal(stable(a).hash,stable(b).hash)
assert.notEqual(stable(a).hash,stable({...b,scope:"乙站"}).hash)
console.log("换问题仍相同，换站点则不同",stable(a).hash.slice(0,12))
