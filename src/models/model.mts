// 默认只演示响应解析。显式 --live 才会发出请求并可能计费。
const live = process.argv.includes("--live")

export type Msg = {role:"system"|"user"|"assistant", content:string}
export type Model = (messages:Msg[], signal?:AbortSignal)=>Promise<string>
export const ask:Model = async (messages, signal)=>{
  // 一次调用的请求体。这里只组装数据，还没有发送网络请求。
  const body = {model:process.env.MODEL, messages}
  if (!live) {
    // 离线决策只读取尾部，模拟模型在看到工具结果后改为提交答案。
    const last = messages.at(-1)!.content
    if (last.startsWith("{")) return JSON.stringify({final:JSON.parse(last).observation})
    return JSON.stringify({tool:"lookup",arg:last.slice(2)})
  }
  const {MODEL_URL, API_KEY, MODEL} = process.env
  if (!MODEL_URL || !API_KEY || !MODEL) throw Error("请配置 MODEL_URL、API_KEY 和 MODEL")
  // fetch 在这里才真正联网。HTTP 错误仍可能返回 Response 对象。
  const response = await fetch(MODEL_URL, {
    method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer "+API_KEY},
    body:JSON.stringify(body),
    signal:signal ? AbortSignal.any([signal,AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000)
  })
  if (!response.ok) throw Error("模型 HTTP "+response.status)
  const result = await response.json()
  // 只取第一个候选。兼容接口若返回内容数组，需要另行定义解析协议。
  const text = result.choices?.[0]?.message?.content
  if (typeof text !== "string") throw Error("没有文本")
  return text
}
