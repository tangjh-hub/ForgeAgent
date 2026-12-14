import {open,submit,load} from "../storage/sqlite.mts"
import {create} from "./task.mts"
import {tickets,summary} from "./idempotency.mts"
import {approve,cancel} from "./control.mts"
import {drain} from "./worker.mts"
import {mkdirSync} from "node:fs"
import {join} from "node:path"
const [cmd,id="",arg=""]=process.argv.slice(2)
const dir=process.env.FORGE_DIR??".forge"
mkdirSync(dir,{recursive:true,mode:0o700})
const db=open(join(dir,"tasks.db"))
const out=tickets(join(dir,"orders.db"))
try {
  switch(cmd) {
    case "submit":submit(db,create(id,arg?Number(arg):300));break
    case "work":
    case "watch":
      await drain(db,{out,committed:t=>console.log(t.id,t.cursor+"/"+t.total)},cmd==="watch")
      break
    case "approve":approve(db,id,arg);break
    case "cancel":cancel(db,id);break
    case "events":
      for(const row of db.prepare("SELECT seq,at,body FROM events WHERE id=? ORDER BY seq").all(id))
        console.log(row.seq,row.at,row.body)
      break
    case "status":break
    default:throw Error("使用 submit ID [数量] / work / watch / status ID / approve ID 摘要 / cancel ID / events ID")
  }
  if(id && cmd!=="events"){
    const t=load(db,id)
    console.log(t)
    if(t.state==="WAITING") console.log("核对后批准",summary(db,t))
    if(t.receipt)console.log(out.prepare("SELECT body FROM orders WHERE k=?").get(t.receipt))
  }
} finally {out.close();db.close()}
