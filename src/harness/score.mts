import type {Step} from "./plan.mts"
export type Case={expected:Step,actual?:Step}
export function score(rows:Case[]){
  if(!rows.length)throw Error("空评测集")
  const matched=rows.filter(x=>x.expected.name===x.actual?.name)
  const exact=matched.filter(x=>x.expected.arg===x.actual?.arg)
  return {samples:rows.length,tool:matched.length/rows.length,
    argumentWhenToolCorrect:matched.length?exact.length/matched.length:null,
    exact:exact.length/rows.length}
}
