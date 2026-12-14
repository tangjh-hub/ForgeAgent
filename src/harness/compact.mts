import {fit,type Count} from "./budget.mts"
import {stable} from "./prefix.mts"
import type {Input} from "./view.mts"
export type Facts={evidence:Record<string,string>,unknown:string[],pending:string[]}
export function compact(input:Input,facts:Facts,window=6000,reserve=512,count?:Count){
  const {ordered,hash}=stable(input)
  const first=fit(ordered,window,reserve,count)
  if(first.drop===0)return {...first,hash}
  // 只采用宿主持有的证据。旧模型回复不能自行升级成事实。
  const goal=JSON.stringify({question:input.goal,verified:facts})
  const packed=fit({...ordered,goal,history:ordered.history.slice(first.drop)},window,reserve,count)
  return {...packed,drop:first.drop+packed.drop,hash}
}
