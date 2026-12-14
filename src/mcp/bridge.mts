// 只演练 MCP 的 tools/call 数据形状，transport 由调用方注入
type Reply = {id:number,result?:{isError?:boolean,content:{type:string,text?:string}[]}}
export function remote(send:(packet:object)=>Promise<Reply>) {
  let serial = 0
  return async (device:string)=>{
    const id = ++serial
    // 只构造调用包，如何跨进程发送由 send 的实现决定。
    const reply = await send({jsonrpc:"2.0",id,method:"tools/call",
      params:{name:"device_info",arguments:{device}}})
    if (reply.id!==id || !reply.result || reply.result.isError) throw Error("远端失败")
    const text = reply.result.content.find(c=>c.type==="text")?.text
    if (!text) throw Error("缺少文本")
    return text
  }
}
