import {tools} from "../tools/tools.mts"
import type {Scope} from "./policy.mts"
const index=[
  {name:"lookup",words:["INC-","查单","告警"]},
  {name:"sop",words:["复核","规程","SOP"]},
  {name:"device",words:["设备","资料"]}
]
export function search(text:string,scope:Scope,k=2){
  if(scope.site!=="A"||!Number.isInteger(k)||k<1)return {}
  const hits=index.filter(x=>scope.grants.includes(x.name))
    .map(x=>({...x,score:x.words.filter(w=>text.includes(w)).length}))
    .filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score)
  return Object.fromEntries(hits.slice(0,k).map(x=>[x.name,tools.get(x.name)!.help]))
}
