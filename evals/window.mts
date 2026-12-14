import {context} from "../src/context/context.mts"
import type {Msg} from "../src/models/model.mts"
const log:Msg[] = [
  {role:"system",content:"按记录回答"},
  {role:"user",content:"查 INC-042"},
  {role:"assistant",content:"旧".repeat(300)},
  {role:"user",content:"查 INC-999"}
]
console.log(context(log,100),log.length)
