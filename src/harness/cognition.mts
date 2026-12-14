import {memory} from "./memory.mts"
import {todo} from "./todo.mts"
import type {Evidence} from "./plan.mts"
import {allowed,type Scope} from "./policy.mts"
import type {DB} from "../storage/sqlite.mts"
export function cognition(db:DB,user:string,scope:Scope,goal:string,revision:string){
  const mem=memory(db,user,scope)
  function remember(known:Evidence){
    const pending=todo(scope.id,known).pending
    mem.saveTask(JSON.stringify({goal,revision,known,pending,unknown:["根因"]}))
  }
  function restore(){
    const row=mem.task()
    if(!row)throw Error("无历史任务")
    const old=JSON.parse(row)
    if(old.goal!==goal||old.revision!==revision)throw Error("目标或证据版本变化")
    // 不信任旧的下一步指令，按当前权限和规则重新推导。
    const known:Evidence=old.known
    for(const key of Object.keys(known)){
      const [name,arg]=key.split(":")
      if(!allowed(scope,{name,arg}))throw Error("证据权限失效")
    }
    const pending=todo(scope.id,known).pending
    if(!pending.every(s=>allowed(scope,s)))throw Error("待办未获授权")
    return {goal,known,pending,unknown:old.unknown as string[]}
  }
  return {remember,restore}
}
