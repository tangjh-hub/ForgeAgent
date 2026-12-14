import {randomUUID} from "node:crypto"
import {tx,save,type DB} from "../storage/sqlite.mts"
import {resume} from "./recovery.mts"
import {release} from "./lease.mts"
export function claim(db:DB,ms=5000) {
  if (!Number.isInteger(ms)||ms<100) throw Error("租约过短")
  return tx(db,()=>{
    const row=db.prepare("SELECT id FROM queue WHERE due<=? ORDER BY due,id LIMIT 1").get(Date.now())
    if (!row) return
    const t=resume(db,String(row.id))
    if (t.until>Date.now()) throw Error("租约尚未到期")
    if (t.state!=="ISSUING" && (!t.allowed || t.deadline<=Date.now())) {
      release(t)
      save(db,t,"FAILED","授权或期限失效")
      return
    }
    t.epoch++
    t.owner=randomUUID()
    t.until=Date.now()+ms
    t.due=0
    return save(db,t,t.state==="ISSUING"?"ISSUING":"RUNNING","领取")
  })
}
