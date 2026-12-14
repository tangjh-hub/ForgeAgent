export type Usage={input:number,output:number}
export function metrics(times:number[],usage?:Usage,perMillion?:Usage){
  if(!times.length || times.some(x=>!Number.isFinite(x)||x<0))throw Error("耗时无效")
  const sorted=[...times].sort((a,b)=>a-b)
  const pct=(p:number)=>sorted[Math.ceil(p*sorted.length)-1]
  // 无真实 usage 或单价时保留空值，不能拿字符数充当账单。
  const cost=usage&&perMillion?
    (usage.input*perMillion.input+usage.output*perMillion.output)/1e6:null
  return {n:times.length,p50Ms:pct(.5),p95Ms:pct(.95),cost}
}
