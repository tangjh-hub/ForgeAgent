import {spawnSync} from "node:child_process"
import {fileURLToPath} from "node:url"
for(let i=43;i<=66;i++){
  const path=fileURLToPath(new URL(i+".mts",import.meta.url))
  const r=spawnSync(process.execPath,["--experimental-strip-types",path],{encoding:"utf8",timeout:90000})
  if(r.status!==0)throw Error("第 "+i+" 讲失败 "+(r.error??r.stderr))
  console.log(i,"通过")
}
