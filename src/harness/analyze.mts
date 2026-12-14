import {tools} from "../tools/tools.mts"
import {family} from "./family.mts"
import {compact} from "./compact.mts"
import {hooks} from "./hooks.mts"
import {trace} from "./replay.mts"
import {protect,type Scope} from "./policy.mts"
import {plan,type Evidence,type Step} from "./plan.mts"
import {verify} from "./verify.mts"
import {key,record,todo} from "./todo.mts"
import {search} from "./search.mts"
import {pool} from "./pool.mts"
import {exchange} from "./exchange.mts"
import {decode,proposal,type Call,type Message} from "./native.mts"
import type {Round} from "./view.mts"
import {cognition} from "./cognition.mts"
import type {DB} from "../storage/sqlite.mts"

type Assistant=Extract<Message,{role:"assistant"}>
type Body=ReturnType<typeof compact>["body"]
export type Decide=(body:Body,signal?:AbortSignal)=>Promise<Assistant>
export type Options={signal?:AbortSignal,decide?:Decide,limit?:number,
  resume?:{db:DB,user:string,revision:string,restore:boolean}}

// 教学替身故意在查完告警后就说完成，让验证器真正拦一次。
function offline(id:string,known:Evidence,retry?:Step):Assistant{
  const next=retry??plan(id,known,false)[0]
  if(!next)return {role:"assistant",content:"做完了"}
  return {role:"assistant",content:null,tool_calls:[proposal("c"+Object.keys(known).length,next.name,next.arg)]}
}

export async function analyze(scope:Scope,opts:Options={}){
  const {id}=scope
  if(scope.site!=="A"||!/^INC-\d{3}$/.test(id)||!scope.grants.includes("lookup"))
    throw Error("范围无效")
  const goal="查单 "+id+"，按证据汇总并查复核规程"
  const saved=opts.resume
  const memory=saved&&cognition(saved.db,saved.user,scope,goal,saved.revision)
  let known:Evidence=saved?.restore?memory!.restore().known:{}
  const history:Round[]=[]
  const team=family(scope,opts.limit??10,opts.signal)
  const bus=hooks(),log=trace(),feedback:string[]=[],calls:Step[]=[]
  bus.use(log.listen)
  const schedule=pool(2)
  const execute=bus.wrap(protect(scope,async step=>{
    opts.signal?.throwIfAborted()
    calls.push(step)
    if(step.name==="sop")return (await team.delegate(step.arg)).text
    team.spend()
    const tool=tools.get(step.name)
    if(!tool||!tool.valid(step.arg))throw Error("不合法的参数")
    return tool.execute(step.arg)
  }))
  const result=await bus.session(async()=>{
    let retry:Step|undefined
    for(let turn=0;turn<6;turn++){
      team.spend()
      const allowed=search(goal,scope)
      const pending=todo(id,known).pending
      const snapshot=compact({goal:JSON.stringify({goal,known,pending}),scope:scope.site,allowed,history},
        {evidence:known,unknown:["根因"],pending:pending.map(key)})
      const reply=opts.decide?await opts.decide(snapshot.body,opts.signal):offline(id,known,retry)
      opts.signal?.throwIfAborted()
      const actions:Call[]=reply.tool_calls??[]
      if(!actions.length){
        await bus.fire("verify")
        const verdict=verify(id,known)
        if(verdict.ok||verdict.reason==="未登记，停止")return verdict
        retry=verdict.next??pending[0]
        if(!retry)throw Error(verdict.reason)
        feedback.push(verdict.reason)
        history.push([reply,{role:"user",content:"验收未过："+verdict.reason}])
        continue
      }
      // 本业务先查单再检索。不能把两个有依赖的动作提前同时执行。
      if(actions.length!==1 || !pending.length)throw Error("动作顺序不符")
      const job=decode(actions[0])
      if(!Object.hasOwn(allowed,job.name)||key(job)!==key(pending[0]))throw Error("范围或参数不符")
      const [out]=await schedule(actions,j=>({key:j.arg,write:false}),
        j=>execute({name:j.name,arg:j.arg}),opts.signal)
      if(out.status==="rejected")throw out.reason
      opts.signal?.throwIfAborted()
      history.push(exchange(actions,[out.value]))
      known=record(id,known,job,out.value.text)
      memory?.remember(known)
      retry=undefined
    }
    throw Error("超过决策轮数")
  })
  return {result,feedback,calls,trace:log.jsonl(),remaining:team.remaining()}
}
