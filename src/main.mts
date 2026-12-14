import {trace} from "./observability/trace.mts"
import {extensions} from "./extensions/extensions.mts"
import {preference} from "./memory/memory.mts"
import {run} from "./core/agent.mts"
const controller = new AbortController()
process.once("SIGINT",()=>controller.abort())
if (process.argv.includes("--cancel")) controller.abort()
const id = process.argv[2]?.startsWith("INC-") ? process.argv[2] : "INC-042"
const ext = extensions()
ext.use((name,arg)=>{
  if (name==="lookup" && arg!==id) throw Error("范围外")
})
const dispose = ext.use(name=>console.log("准备执行",name))
try {
  console.log(await run(id, {
    task:process.env.TASK,
    before:ext.before,
    style:preference("style.txt",process.env.STYLE),
    from:process.env.FROM,
    file:process.env.LOG,
    limit:Number(process.env.STEPS ?? 4),
    signal:controller.signal,
    emit:trace(console.log)
  }))
} finally { dispose() }
