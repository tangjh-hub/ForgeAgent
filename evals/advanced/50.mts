import assert from "node:assert/strict"
import {compact} from "../../src/harness/compact.mts"
const facts={evidence:{"INC-042":"14:23 恢复"},unknown:["根因"],pending:["复核"]}
const v=compact({goal:"分析",scope:"甲",allowed:{},history:[
  [{role:"assistant",content:"猜测".repeat(1000)}],[{role:"user",content:"继续"}]
]},facts,1300,100)
const text=JSON.stringify(v.body)
assert.ok(text.includes("14:23") && text.includes("根因") && !text.includes("猜测"))
console.log("压缩了",v.drop,"轮，保留",v.body.messages[1].content)
