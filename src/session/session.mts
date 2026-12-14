import {appendFileSync,existsSync,readFileSync} from "node:fs"
import {randomUUID} from "node:crypto"
import type {Msg} from "../models/model.mts"
type Entry = {id:string,parent:string|null,msg:Msg}
export function session(file:string,from?:string) {
  const rows:Entry[] = existsSync(file)
    ? readFileSync(file,"utf8").split("\n").filter(Boolean).map(line=>JSON.parse(line)) : []
  // 文件是追加顺序，读取某个分支则要按父子关系走。
  const index = new Map(rows.map(e=>[e.id,e]))
  const messages:Msg[] = []
  let head = from ?? rows.at(-1)?.id ?? null
  const seen = new Set<string>()
  for (let cursor:string|null=head; cursor!==null;) {
    const entry:Entry|undefined = index.get(cursor)
    if (!entry || seen.has(cursor)) throw Error("分支断裂或成环")
    seen.add(cursor)
    messages.unshift(entry.msg)
    cursor = entry.parent
  }
  function add(msg:Msg) {
    // 新节点只指向当前分支的尾部，兄弟分支不会被改写。
    const row = {id:randomUUID(),parent:head,msg}
    appendFileSync(file,JSON.stringify(row)+"\n",{mode:0o600})
    head = row.id
    messages.push(msg)
  }
  return {messages,add}
}
