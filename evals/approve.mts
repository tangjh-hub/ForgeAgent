import {save} from "../src/security/approval.mts"
const preview = "演练草稿，不是正式记录"
console.log(preview)
console.log(save("INC-000",preview,process.argv.includes("--approve")))
