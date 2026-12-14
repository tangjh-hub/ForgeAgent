import {guard} from "./lease.mts"
import {load,save,tx,type DB} from "../storage/sqlite.mts"
import type {Task} from "./task.mts"
export function checkpoint(db:DB,token:Task,n:number,value:string) {
  return tx(db,()=>{
    const t=load(db,token.id)
    guard(t,token)
    if (t.state!=="RUNNING" || n!==t.cursor+1 || n>t.total) throw Error("步骤冲突")
    db.prepare("INSERT INTO results VALUES(?,?,?)").run(t.id,n,value)
    t.cursor=n
    t.attempt=0
    return save(db,t,"RUNNING","已提交设备 "+n)
  })
}
