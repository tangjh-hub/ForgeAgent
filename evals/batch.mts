import {run} from "../src/core/agent.mts"
const ids = ["INC-042","INC-999"]
const jobs = ids.map((id,i)=>{
  // 控制器归当前请求所有，取消时不能打断其他请求。
  const c = new AbortController()
  if (i===1) c.abort()
  return run(id,{signal:c.signal})
})
const results = await Promise.allSettled(jobs)
results.forEach((r,i)=>console.log(ids[i],r.status,r.status==="fulfilled"?r.value:r.reason.name))
