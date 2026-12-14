import {analyze} from "../harness/analyze.mts"
import {replay} from "../harness/replay.mts"
const id=process.argv[2]??"INC-042"
const answer=await analyze({id,site:"A",grants:["lookup","sop"]})
console.log(replay(answer.trace))
console.log("纠偏记录",answer.feedback)
console.log(answer.result.report??answer.result.reason)
