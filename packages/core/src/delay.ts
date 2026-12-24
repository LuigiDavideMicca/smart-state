// `writeDebounce` and `writeThrottle`.

/** When a write is due: debounced, throttled or at the end of the microtask. */
export interface Delay {
  readonly pending: () => boolean
  /** False: write now, nothing delays it. */
  schedule: (debounce: number | 'microtask' | undefined, throttle: number | undefined) => boolean
  /** Drop the pending write; returns whether there was one. */
  cancel: () => boolean
}

export const createDelay = (write: () => void): Delay => {
  let timer: ReturnType<typeof setTimeout> | undefined
  /** the pending microtask, or the one a cancel left behind */
  let batch: object | undefined
  let due = 0
  let fireAt = 0
  let last = -Infinity
  const run = (): void => {
    last = Date.now()
    write()
  }
  const arm = (at: number): void => {
    due = at
    // A pending timer firing earlier stays and re-arms itself for the rest:
    // a keystroke doesn't cost a clearTimeout + setTimeout.
    if (timer !== undefined && fireAt <= at) return
    clearTimeout(timer)
    fireAt = at
    timer = setTimeout(() => {
      timer = undefined
      if (Date.now() < due) arm(due)
      else run()
    }, at - Date.now())
  }
  return {
    pending: () => timer !== undefined || batch !== undefined,
    schedule: (debounce, throttle) => {
      if (debounce === 'microtask') {
        if (batch) return true
        const mine = (batch = {})
        queueMicrotask(() => {
          if (batch !== mine) return
          batch = undefined
          run()
        })
        return true
      }
      if (debounce !== undefined) arm(Date.now() + debounce)
      else if (throttle !== undefined) {
        if (timer !== undefined) return true
        const now = Date.now()
        if (now - last >= throttle) {
          last = now
          return false
        }
        arm(last + throttle)
      } else return false
      return true
    },
    cancel: () => {
      const had = timer !== undefined || batch !== undefined
      clearTimeout(timer)
      timer = batch = undefined
      return had
    }
  }
}
