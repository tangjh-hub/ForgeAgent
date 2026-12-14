import type {Options} from "../core/events.mts"
export function extensions() {
  // 每次创建新容器，监听器不会意外跨任务共享。
  const listeners = new Set<NonNullable<Options["before"]>>()
  function use(fn:NonNullable<Options["before"]>) {
    listeners.add(fn)
    return ()=>listeners.delete(fn)
  }
  function before(name:string,arg:string) {
    for (const fn of listeners) fn(name,arg)
  }
  return {use,before}
}
