import type {Msg} from "../models/model.mts"
export function context(history:Msg[],budget=6000) {
  const turns:Msg[][] = []
  for (const msg of history.slice(1)) {
    if (msg.role==="user" && msg.content.startsWith("查 ")) turns.push([])
    turns.at(-1)?.push(msg)
  }
  const cost = (msg:Msg)=>Array.from(msg.content).length+8
  let left = budget-cost(history[0])
  // 从最新轮向前试装，数组内部仍保持从旧到新的顺序。
  const selected:Msg[] = []
  for (const turn of turns.reverse()) {
    const size = turn.reduce((sum,msg)=>sum+cost(msg),0)
    if (size>left) {
      if (!selected.length) throw Error("当前轮超出上下文预算")
      break
    }
    selected.unshift(...turn)
    left -= size
  }
  const omitted = history.slice(1,history.length-selected.length)
  const ids = omitted.filter(m=>m.role==="user" && /^查 INC-\d{3}$/.test(m.content))
    .map(m=>m.content.slice(2))
  // 只保存可以重新查询的编号，不压缩或猜测事故结论。
  const hint:Msg = {role:"user",content:"旧轮索引，仅供重新查询："+[...new Set(ids)].slice(-3).join(",")}
  if (ids.length && cost(hint)<=left) selected.unshift(hint)
  return [history[0], ...selected]
}
