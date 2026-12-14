import type {Listener,Phase} from "./hooks.mts"
import type {Step} from "./plan.mts"
type Entry={seq:number,ms:number,phase:Phase,name?:string}
export function trace(){
  const start=performance.now()
  const rows:Entry[]=[]
  const listen:Listener=(phase:Phase,step?:Readonly<Step>)=>{
    rows.push({seq:rows.length+1,ms:Math.round(performance.now()-start),phase,name:step?.name})
  }
  return {listen,jsonl:()=>rows.map(row=>JSON.stringify(row)).join("\n")}
}
// 只读取日志，不重新执行任何工具。
export function replay(text:string){
  const rows:Entry[]=text.split("\n").filter(Boolean).map(s=>JSON.parse(s))
  if(rows.some((r,i)=>r.seq!==i+1))throw Error("轨迹缺帧")
  return rows.map(r=>[r.seq,r.phase,r.name].filter(Boolean).join(" ")).join(" → ")
}
