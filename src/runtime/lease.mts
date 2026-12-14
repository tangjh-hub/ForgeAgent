import {tx,save,load,type DB} from "../storage/sqlite.mts"
import type {Task} from "./task.mts"
export function guard(t:Task,token:Task) {
  if (!t.owner || t.owner!==token.owner || t.epoch!==token.epoch ||
      t.until<=Date.now() || t.state!==token.state) throw Error("租约失效")
}
export function release(t:Task) {
  t.owner=""
  t.until=0
}
export function heartbeat(db:DB,token:Task,ms:number) {
  tx(db,()=>{
    const t=load(db,token.id)
    guard(t,token)
    t.until=Date.now()+ms
    save(db,t,t.state,"续租")
  })
}
