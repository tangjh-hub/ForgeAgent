import assert from "node:assert/strict"
import {open} from "../../src/storage/sqlite.mts"
import {cognition} from "../../src/harness/cognition.mts"
import {mkdtempSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {repair} from "../../src/harness/repair.mts"
import {tools} from "../../src/tools/tools.mts"
const dir=mkdtempSync(tmpdir()+"/cognition-"),file=dir+"/m.db"
const scope={site:"A",id:"INC-042",grants:["lookup","sop"]}
const db=open(file)
cognition(db,"甲",scope,"交接","v1").remember({"lookup:INC-042":"UPS-A01，根因未确认"})
db.close()
const next=open(file)
try {
  assert.throws(()=>cognition(next,"甲",scope,"交接","v2").restore())
  assert.throws(()=>cognition(next,"甲",{...scope,grants:[]},"交接","v1").restore())
  const state=cognition(next,"甲",scope,"交接","v1").restore()
  const calls:string[]=[]
  const result=await repair(scope.id,async s=>{
    calls.push(s.name)
    return tools.get(s.name)!.execute(s.arg)
  },2,state.known)
  assert.deepEqual(calls,["sop"])
  assert.ok(result.check.ok)
  console.log("恢复后只调用",calls,state.unknown)
} finally {next.close();rmSync(dir,{recursive:true})}
