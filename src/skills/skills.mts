import {readFileSync} from "node:fs"
export function skill(task:string) {
  if (task!=="handoff") return ""
  return readFileSync(new URL("./handoff.txt",import.meta.url),"utf8")
}
