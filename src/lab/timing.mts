import {appendFileSync} from "node:fs"
import {join} from "node:path"
export type Span={name:string,start:number,end:number,detail:string}
export const now=()=>performance.timeOrigin+performance.now()
export function timing(dir:string){
  const path=join(dir,"trace.jsonl")
  function log(name:string,start:number,detail:string){
    const span:Span={name,start,end:now(),detail}
    appendFileSync(path,JSON.stringify(span)+"\n")
  }
  function sync<T>(name:string,detail:string,fn:()=>T){
    const start=now()
    try{return fn()}catch(e){detail+=" · 拒绝或失败";throw e}finally{log(name,start,detail)}
  }
  async function measure<T>(name:string,detail:string,fn:()=>Promise<T>){
    const start=now()
    try{return await fn()}catch(e){
      detail+=" · "+(e instanceof Error?e.name:"异常")
      throw e
    }finally{log(name,start,detail)}
  }
  return {log,sync,measure}
}
export type Clock=ReturnType<typeof timing>
