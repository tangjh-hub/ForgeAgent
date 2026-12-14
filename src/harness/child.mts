import {remoteSop} from "../mcp/client.mts"
import {protect,type Scope} from "./policy.mts"
import {build} from "./view.mts"
import {proposal,decode} from "./native.mts"
// 子任务不接收父对话、审批信息或数据库连接。
export async function reviewChild(parent:Scope,kind:string,signal?:AbortSignal){
  const scope={...parent,grants:parent.grants.filter(g=>g==="sop")}
  if(!scope.grants.length || scope.site!=="A")throw Error("不能委派")
  const view=build({goal:"只查规程 "+kind,scope:scope.site,allowed:{sop:"规程"},history:[]})
  const step=decode(proposal("review",view.tools[0].function.name,kind))
  const execute=protect(scope,s=>remoteSop(s.arg,signal))
  return {source:"sop",text:await execute(step)}
}
