import assert from "node:assert/strict"
import {trace,replay} from "../../src/harness/replay.mts"
import {hooks} from "../../src/harness/hooks.mts"
const h=hooks(),t=trace()
h.use(t.listen)
await h.session(()=>h.wrap(async()=>"正文")({name:"lookup",arg:"INC-042"}))
assert.ok(!t.jsonl().includes("INC-042"))
assert.throws(()=>replay(t.jsonl().split("\n").slice(1).join("\n")))
console.log(replay(t.jsonl()))
