import {writeFileSync} from "node:fs"
export function save(id:string,report:string,approved=false) {
  if (!approved) return "只读，未保存"
  if (!/^INC-\d{3}$/.test(id)) throw Error("非法编号")
  try {
    writeFileSync(id+".txt",report,{flag:"wx",mode:0o600})
    return "已保存"
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code==="EEXIST") return "文件已存在，未覆盖"
    throw e
  }
}
