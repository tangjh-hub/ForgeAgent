import {load,type DB} from "../storage/sqlite.mts"
export function resume(db:DB,id:string) {
  const t=load(db,id)
  const r=db.prepare("SELECT count(*) AS n,max(n) AS last,min(n) AS first FROM results WHERE id=?").get(id)!
  if (r.n!==t.cursor || (t.cursor>0 && (r.first!==1 || r.last!==t.cursor)))
    throw Error("检查点与结果不一致")
  return t
}
