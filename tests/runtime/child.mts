// 只在父测试创建的隔离目录里执行。故障点只终止当前子进程。
import {open} from "../../src/storage/sqlite.mts"
import {tickets} from "../../src/runtime/idempotency.mts"
import {drain} from "../../src/runtime/worker.mts"
import {claim} from "../../src/runtime/scheduler.mts"
import {inspect} from "../../src/dcim/inspection.mts"
import {appendFileSync} from "node:fs"
if (!process.env.FORGE_TEST) throw Error("请从 runtime 测试启动")
const db=open("tasks.db")
const out=tickets("orders.db")
const mode=process.argv[2]
if(mode==="race") {
  console.log(claim(db,5000)?"won":"lost")
} else {
  await drain(db,{
    out,lease:400,
    query:async(n,signal)=>{
      appendFileSync("calls.log",n+"\n")
      return inspect(n,signal)
    },
    committed:t=>{
      if(mode==="crash137" && t.cursor===137) process.kill(process.pid,"SIGKILL")
    },
    afterWrite:()=>{
      if(mode==="lostReceipt") process.kill(process.pid,"SIGKILL")
    }
  })
}
db.close()
out.close()
