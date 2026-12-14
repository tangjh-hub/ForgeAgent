export function principal(auth?:string) {
  if (auth==="Bearer demo-a") return {user:"alice",allowed:new Set(["INC-042"])}
  if (auth==="Bearer demo-b") return {user:"bob",allowed:new Set(["INC-999"])}
  return undefined
}
