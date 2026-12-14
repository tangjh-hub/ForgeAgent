import type {DB} from "../storage/sqlite.mts"
import type {Scope} from "./policy.mts"
export function memory(db:DB,user:string,scope:Scope){
  db.exec("CREATE TABLE IF NOT EXISTS memory(k TEXT PRIMARY KEY,body TEXT)")
  const pref=JSON.stringify([scope.site,user,"style"])
  const task=JSON.stringify([scope.site,user,scope.id,"task"])
  const short:string[]=[]
  function read(k:string){
    const r=db.prepare("SELECT body FROM memory WHERE k=?").get(k)
    return r?String(r.body):undefined
  }
  function write(k:string,body:string){
    db.prepare("INSERT OR REPLACE INTO memory VALUES(?,?)").run(k,body)
  }
  return {short,style:()=>read(pref),task:()=>read(task),
    saveTask:(body:string)=>write(task,body),
    prefer:(value:string)=>{
      if(!["时间线","简明"].includes(value))throw Error("无效偏好")
      write(pref,value)
    }}
}
