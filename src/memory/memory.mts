import {readFileSync,writeFileSync,existsSync} from "node:fs"
export function preference(path:string, choice?:string) {
  const value = choice ?? (existsSync(path)?readFileSync(path,"utf8"):"简明")
  if (!["简明","时间线"].includes(value)) throw Error("模板无效")
  if (choice) writeFileSync(path,value,{mode:0o600})
  return value
}
