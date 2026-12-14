import {createHash} from "node:crypto"
import {build,type Input} from "./view.mts"
// 固定同一权限集合的顺序。指纹只用于比较本地结构，不缓存现场数据。
export function stable(input:Input){
  const allowed=Object.fromEntries(Object.entries(input.allowed).sort(([a],[b])=>a<b?-1:a>b?1:0))
  const {model,tools,messages}=build({...input,allowed})
  const prefix=JSON.stringify([model,tools,messages[0],input.scope])
  const hash=createHash("sha256").update(prefix).digest("hex")
  return {hash,ordered:{...input,allowed}}
}
