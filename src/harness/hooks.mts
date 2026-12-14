import type {Step} from "./plan.mts"
import type {Execute} from "./repair.mts"
export type Phase="start"|"before"|"after"|"failure"|"verify"|"stop"|"end"
export type Listener=(phase:Phase,step?:Readonly<Step>)=>void|Promise<void>
export function hooks(){
  const listeners=new Set<Listener>()
  function use(fn:Listener){listeners.add(fn);return ()=>listeners.delete(fn)}
  async function fire(phase:Phase,step?:Step){
    for(const fn of listeners) await fn(phase,step)
  }
  async function session<T>(work:()=>Promise<T>){
    try {
      await fire("start")
      const result=await work()
      await fire("stop")
      return result
    } finally {await fire("end")}
  }
  function wrap(execute:Execute):Execute{
    return async input=>{
      const step=Object.freeze({...input})
      try {
        await fire("before",step)
        const text=await execute(step)
        await fire("after",step)
        return text
      } catch(e){await fire("failure",step);throw e}
    }
  }
  return {use,fire,session,wrap}
}
