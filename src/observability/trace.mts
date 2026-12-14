import {randomUUID} from "node:crypto"
import type {Event} from "../core/events.mts"
export function trace(output:(line:string)=>void) {
  const runId = randomUUID()
  const start = performance.now()
  let seq = 0
  return (e:Event)=>output(JSON.stringify({
    runId,seq:++seq,ms:Math.round(performance.now()-start),
    phase:e.phase,step:e.step,tool:e.detail
  }))
}
