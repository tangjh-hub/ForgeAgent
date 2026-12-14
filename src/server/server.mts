import {principal} from "../security/identity.mts"
import {createServer} from "node:http"
import {handoff} from "../dcim/handoff.mts"
export const server = createServer(async (req,res)=>{
  const path = req.url ?? "/"
  const url = new URL("http://localhost"+(path.startsWith("/")?path:"/"))
  const id = url.searchParams.get("id") ?? ""
  if (req.method!=="GET" || url.pathname!=="/events" || !/^INC-\d{3}$/.test(id)) {
    res.writeHead(400).end()
    return
  }
  // 身份来自模拟服务端映射，URL 参数不能扩大可见范围。
  const who = principal(req.headers.authorization)
  if (!who) { res.writeHead(401).end(); return }
  if (!who.allowed.has(id)) { res.writeHead(403).end(); return }
  // 控制器归当前请求所有，取消时不能打断其他请求。
  const c = new AbortController()
  res.on("close",()=>c.abort())
  res.writeHead(200,{"Content-Type":"text/event-stream","Cache-Control":"no-store"})
  const send = (data:unknown)=>res.write("data: "+JSON.stringify(data)+"\n\n")
  try {
    const {report,status} = await handoff(id,{signal:c.signal,emit:send})
    send({text:report || status,status})
  } catch {
    if (!c.signal.aborted) send({error:"运行失败"})
  } finally { res.end() }
})
