export type State = "QUEUED"|"RUNNING"|"RETRY"|"WAITING"|"ISSUING"|"DONE"|"CANCELLED"|"FAILED"
export type Task = ReturnType<typeof create>
export function create(id:string,total=300) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !Number.isInteger(total) || total<1 || total>300)
    throw Error("编号或数量无效")
  return {id,total,state:"QUEUED" as State,cursor:0,version:0,
    epoch:0,owner:"",until:0,due:0,attempt:0,budget:total*4,
    deadline:Date.now()+4*3600000,allowed:true,digest:"",receipt:""}
}
const edges:Record<State,State[]> = {
  QUEUED:["RUNNING","CANCELLED","FAILED"],
  RUNNING:["RUNNING","WAITING","RETRY","CANCELLED","FAILED"],
  RETRY:["RUNNING","CANCELLED","FAILED"],
  WAITING:["ISSUING","CANCELLED","FAILED"],
  ISSUING:["ISSUING","DONE","FAILED"],
  DONE:[],FAILED:[],CANCELLED:[]
}
export function move(t:Task,next:State) {
  if (!edges[t.state].includes(next)) throw Error(t.state+" 不能转到 "+next)
  t.state=next
  t.version++
}
