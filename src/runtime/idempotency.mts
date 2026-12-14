import {DatabaseSync} from "node:sqlite"
import {createHash} from "node:crypto"
import {tx,load,save,type DB} from "../storage/sqlite.mts"
import {guard,release} from "./lease.mts"
import type {Task} from "./task.mts"
export function summary(db:DB,t:Task) {
  const rows=db.prepare("SELECT n,value FROM results WHERE id=? ORDER BY n").all(t.id)
  if(rows.length!==t.total || t.cursor!==t.total) throw Error("巡检未完成")
  // 专项任务还需要把报告全文绑定到批准摘要，普通巡检沿用原有格式。
  const attachment=(t as Task & {attachment?:string}).attachment
  const content=attachment===undefined?[t.id,rows]:[t.id,rows,attachment]
  const digest=createHash("sha256").update(JSON.stringify(content)).digest("hex")
  const flags=rows.filter(r=>String(r.value).endsWith("待复核")).map(r=>r.n)
  return {id:t.id,total:t.total,flags,digest,...(attachment?{attachment}:{})}
}
// 下游独立提交。任务库回滚时，已经创建的工单仍然存在。
export function tickets(file:string) {
  const db=new DatabaseSync(file)
  db.exec("PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS orders(k TEXT PRIMARY KEY,digest TEXT,body TEXT)")
  return db
}
export function issue(db:DB,out:DB,token:Task,afterWrite?:()=>void) {
  return tx(db,()=>{
    const t=load(db,token.id)
    guard(t,token)
    if(t.state!=="ISSUING") throw Error("缺少写入意图")
    const key="inspection/"+t.id+"/v1"
    const prior=out.prepare("SELECT digest FROM orders WHERE k=?").get(key)
    release(t)
    if(prior && prior.digest!==t.digest) return save(db,t,"FAILED","回执冲突，人工核查")
    if(!prior) {
      const report=summary(db,t)
      if(!t.allowed || Date.now()>=t.deadline || report.digest!==t.digest)
        return save(db,t,"FAILED","批准或时限失效")
      // 本地短写与领取共用任务库锁。不能在此持锁调用远程 API。
      out.prepare("INSERT INTO orders VALUES(?,?,?)").run(key,t.digest,JSON.stringify(report))
      afterWrite?.()
    }
    t.receipt=key
    return save(db,t,"DONE",prior?"对账补记":"已建单")
  })
}
