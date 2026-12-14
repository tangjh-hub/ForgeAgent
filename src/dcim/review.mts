import {run} from "../core/agent.mts"
import type {Options} from "../core/events.mts"
// 子任务单独建历史，只许检索，不允许继承父任务的写权限
export async function review(query:string, parent:Options={}) {
  return run("复核规程",{
    signal:parent.signal, limit:2,
    emit:e=>parent.emit?.({...e,phase:"child."+e.phase}),
    before:(name,arg)=>{
      if (name!=="sop" || arg!==query) throw Error("子任务越界")
    },
    model:async messages=>{
      // 离线决策只读取尾部，模拟模型在看到工具结果后改为提交答案。
      const last = messages.at(-1)!.content
      if (last.startsWith("{")) return JSON.stringify({final:JSON.parse(last).observation})
      return JSON.stringify({tool:"sop",arg:query})
    }
  })
}
