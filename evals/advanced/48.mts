import assert from "node:assert/strict"
import {fit,estimate} from "../../src/harness/budget.mts"
import {build,type Input} from "../../src/harness/view.mts"
const base:Input={goal:"查单",scope:"042",allowed:{},history:[[{role:"user",content:"最新"}]]}
const size=estimate(JSON.stringify(build(base)))
const full:Input={...base,history:[[{role:"user",content:"旧".repeat(200)}],...base.history]}
const fitOne=fit(full,size+80,80)
assert.equal(fitOne.drop,1)
assert.throws(()=>fit(base,size+79,80))
console.log("刚好装下",size,"预留 80，丢掉",fitOne.drop,"轮")
