export type Step={name:string,arg:string}
export type Evidence=Record<string,string>
export function plan(id:string,known:Evidence,needSop=true):Step[]{
  const record=known["lookup:"+id]
  if(!record)return [{name:"lookup",arg:id}]
  if(record==="未登记"||!needSop)return []
  // 先从查询结果读出设备，再决定需要哪条规程。
  const kind=record.match(/^(UPS|温度)/)?.[1]
  if(!kind)throw Error("设备类型不明，转人工")
  return known["sop:"+kind]?[]:[{name:"sop",arg:kind}]
}
