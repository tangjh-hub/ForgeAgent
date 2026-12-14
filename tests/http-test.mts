import {server} from "../src/server/server.mts"
import assert from "node:assert/strict"
import {once} from "node:events"
server.listen(0,"127.0.0.1")
await once(server,"listening")
try {
  const addr = server.address()
  if (!addr || typeof addr==="string") throw Error("端口不可用")
  const url = "http://127.0.0.1:"+addr.port+"/events?id="
  assert.equal((await fetch(url+"bad")).status,400)
  const headers = {Authorization:"Bearer demo-a"}
  assert.equal((await fetch(url+"INC-042")).status,401)
  assert.equal((await fetch(url+"INC-999&user=alice",{headers})).status,403)
  const res = await fetch(url+"INC-042",{headers})
  const events = (await res.text()).trim().split("\n\n").map(s=>JSON.parse(s.slice(6)))
  assert.equal(events[0].phase,"request")
  assert.match(events.at(-1).text,/UPS-A01/)
  console.log("本地 HTTP + SSE 通过",events.length,"帧")
} finally { server.close() }
