// 与 Chat Completions 交换的原生结构。arguments 在传输中仍是字符串。
export type Call={id:string,type:"function",function:{name:string,arguments:string}}
export type Message=
  | {role:"system"|"user",content:string}
  | {role:"assistant",content:string|null,tool_calls?:Call[]}
  | {role:"tool",content:string,tool_call_id:string}
export function schema(name:string,description:string){
  return {type:"function",function:{name,description,strict:true,parameters:{
    type:"object",properties:{arg:{type:"string"}},required:["arg"],additionalProperties:false
  }}}
}
export function request(model:string,messages:Message[],tools:ReturnType<typeof schema>[]){
  return {model,messages,tools,tool_choice:"auto"}
}
export function proposal(id:string,name:string,arg:string):Call{
  return {id,type:"function",function:{name,arguments:JSON.stringify({arg})}}
}
export function decode(call:Call){
  if(!call || call.type!=="function" || typeof call.id!=="string" || !call.id ||
     typeof call.function?.name!=="string" || !call.function.name ||
     typeof call.function.arguments!=="string") throw Error("调用格式错误")
  const x=JSON.parse(call.function.arguments)
  if(!x || Array.isArray(x) || typeof x.arg!=="string" || Object.keys(x).length!==1)
    throw Error("参数不合规")
  return {id:call.id,name:call.function.name,arg:x.arg as string}
}
// 端点由调用者提供。练习仅连接本机测试端口。
export async function complete(url:string,body:ReturnType<typeof request>,signal=AbortSignal.timeout(20000)){
  const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body),signal})
  if(!response.ok)throw Error("模型 HTTP "+response.status)
  const msg=(await response.json()).choices?.[0]?.message
  if(msg?.role!=="assistant")throw Error("缺少助手消息")
  return msg as Extract<Message,{role:"assistant"}>
}
