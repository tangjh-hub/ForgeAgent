import {setTimeout as wait} from "node:timers/promises"
import {device,inspect} from "../dcim/inspection.mts"
import {pool} from "../harness/pool.mts"
import {proposal} from "../harness/native.mts"
import type {Clock} from "./timing.mts"

// 固定教学数据截止点，重启不会悄悄换成另一段时间。
export const cutoff=Date.parse("2026-12-10T16:00:00+08:00")
const hour=3600000
export type Reading={
  n:number,id:string,alarms:{time:string,open:boolean}[],
  sample?:string,maintenance?:string
}
export function history(n:number){
  const offsets=n%17===0?(n%34===0?[26,6,1]:[26,1]):[26]
  return offsets.map(age=>({time:new Date(cutoff-age*hour).toISOString(),open:age===1&&n%51===0}))
    .filter(a=>Date.parse(a.time)>cutoff-24*hour && Date.parse(a.time)<=cutoff)
}
export function summarize(r:Reading){
  return {repeat:r.alarms.length>=2,open:r.alarms.some(x=>x.open),review:r.alarms.length>0}
}
export async function collect(missing:number[],clock:Clock,commit:(r:Reading)=>void,signal:AbortSignal){
  const schedule=pool(8)
  // 八个并发名额。资源键取设备编号，同一台的两项只读补查可以同时发生。
  const calls=missing.map(n=>proposal("scan-"+n,"inspect",String(n)))
  if(!calls.length)return
  const outcomes=await schedule(calls,j=>({key:j.arg,write:false}),async j=>{
    const n=Number(j.arg),id=device(n)
    if(n<1||n>300||!Number.isInteger(n))throw Error("设备越界")
    const alarms=await clock.measure("alarm",id,async()=>{
      await wait(2+n%5,undefined,{signal})
      const seen=await inspect(n,signal)
      const rows=history(n)
      if(seen.endsWith("待复核")!==Boolean(rows.length))throw Error("登记与历史不一致")
      return rows
    })
    const item:Reading={n,id,alarms}
    if(alarms.length){
      // 只把异常设备送到测点和维护记录接口。这两个接口用可重复的本地样例。
      const [sample,maintenance]=await Promise.all([
        clock.measure("sample",id,async()=>{
          await wait(6,undefined,{signal})
          return "输入电压 "+(220+n%4)+" V · 截止时刻样本"
        }),
        clock.measure("maintenance",id,async()=>{
          await wait(4,undefined,{signal})
          return n%2===0?"M-"+n+" 巡检记录":"未找到维护记录"
        })
      ])
      Object.assign(item,{sample,maintenance})
    }
    signal.throwIfAborted()
    commit(item)
    return id
  },signal)
  const bad=outcomes.find(r=>r.status==="rejected")
  if(bad)throw bad.reason
}
