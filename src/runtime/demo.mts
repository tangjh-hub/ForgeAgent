import {open,submit,load,tx,save} from "../storage/sqlite.mts"
import {create} from "./task.mts"
const db=open(":memory:")
submit(db,create("demo",3))
import {drain} from "./worker.mts"
await drain(db,{committed:t=>console.log("提交",t.cursor,"租约代数",t.epoch)})
console.log(load(db,"demo").state)
import {approve} from "./control.mts"
import {tickets} from "./idempotency.mts"
const out=tickets(":memory:")
approve(db,"demo",load(db,"demo").digest)
await drain(db,{out})
console.log(load(db,"demo").state,load(db,"demo").receipt)
out.close()
db.close()
