const docs = [
  {id:"SOP-01",tags:["UPS","电压"],text:"核对告警时间段内的切换与负载记录。"},
  {id:"SOP-02",tags:["温度"],text:"对照同区域测点复核。"}
]
export function retrieve(query:string) {
  const hits = docs.map(d=>({...d,score:d.tags.filter(t=>query.includes(t)).length}))
    .filter(d=>d.score>0).sort((a,b)=>b.score-a.score)
  // 没有正分候选时这里是 undefined，禁止默认返回第一篇规程。
  const best = hits[0]
  return best ? best.id+" "+best.text : "无匹配规程"
}
