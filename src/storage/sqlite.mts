import {DatabaseSync} from "node:sqlite"
import {move,type State,type Task} from "../runtime/task.mts"
export type DB = DatabaseSync
export function open(path:string) {
  const db=new DatabaseSync(path)
  db.exec(`PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,v INTEGER,body TEXT);
    CREATE TABLE IF NOT EXISTS queue(id TEXT PRIMARY KEY,due INTEGER);
    CREATE INDEX IF NOT EXISTS ready ON queue(due);
    CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,id TEXT,at INTEGER,body TEXT);
    CREATE TABLE IF NOT EXISTS results(id TEXT,n INTEGER,value TEXT,PRIMARY KEY(id,n));`)
  return db
}
// 所有事务回调只做同步操作。任务执行期间不占用写锁。
export function tx<T>(db:DB,fn:()=>T):T {
  db.exec("BEGIN IMMEDIATE")
  try {
    const value=fn()
    if (value instanceof Promise) throw Error("事务中不能 await")
    db.exec("COMMIT")
    return value
  } catch(e) {db.exec("ROLLBACK");throw e}
}
export function load(db:DB,id:string):Task {
  const r=db.prepare("SELECT body FROM tasks WHERE id=?").get(id)
  if (!r) throw Error("任务不存在")
  return JSON.parse(String(r.body))
}
function publish(db:DB,t:Task,reason:string) {
  db.prepare("INSERT INTO events(id,at,body) VALUES(?,?,?)")
    .run(t.id,Date.now(),JSON.stringify({...t,reason}))
  if (["WAITING","DONE","FAILED","CANCELLED"].includes(t.state))
    db.prepare("DELETE FROM queue WHERE id=?").run(t.id)
  else db.prepare("INSERT OR REPLACE INTO queue VALUES(?,?)").run(t.id,Math.max(t.until,t.due))
}
export function submit(db:DB,t:Task) {
  tx(db,()=>{
    db.prepare("INSERT INTO tasks VALUES(?,?,?)").run(t.id,t.version,JSON.stringify(t))
    publish(db,t,"接收")
  })
}
// 调用方持有事务。旧版本不能覆盖已经推进的任务。
export function save(db:DB,t:Task,next:State,reason:string) {
  const prev=t.version
  move(t,next)
  const r=db.prepare("UPDATE tasks SET v=?,body=? WHERE id=? AND v=?")
    .run(t.version,JSON.stringify(t),t.id,prev)
  if (!r.changes) throw Error("任务版本已改变")
  publish(db,t,reason)
  return t
}
