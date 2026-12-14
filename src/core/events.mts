import type {Model} from "../models/model.mts"
export type Event = {phase:string,step:number,detail:string}
export type Options = {
  observed?:(name:string,value:string)=>void,
  task?:string,
  before?:(name:string,arg:string)=>void,
  model?:Model,
  style?:string,
  from?:string,
  file?:string,
  limit?:number,
  signal?:AbortSignal,
  emit?:(event:Event)=>void
}
