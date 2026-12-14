import {run} from "../src/core/agent.mts"
console.log(await run("INC-042",{model:async messages=>{
  console.log(messages.map(m=>m.role),messages[0].content)
  return JSON.stringify({final:"提前结束"})
}}))
