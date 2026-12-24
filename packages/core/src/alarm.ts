/** Calls `ring` once the time last set has come; undefined: never. */
export interface Alarm {
  readonly at: () => number | undefined
  readonly set: (at?: number) => void
}

export const createAlarm = (ring: () => void): Alarm => {
  let timer: ReturnType<typeof setTimeout> | undefined
  let at: number | undefined
  let fires = 0
  const arm = (): void => {
    // A pending timer that fires earlier stays and arms itself again: a
    // keystroke doesn't cost a clearTimeout + setTimeout.
    if (at !== undefined && timer !== undefined && fires <= at) return
    clearTimeout(timer)
    timer = undefined
    if (at === undefined) return
    // setTimeout fires at once past ~24.8 days: wait in steps
    const wait = Math.min(Math.max(at - Date.now(), 0), 2 ** 31 - 1)
    fires = Date.now() + wait
    timer = setTimeout(() => {
      timer = undefined
      if (at !== undefined && Date.now() >= at) {
        at = undefined
        ring()
      } else arm()
    }, wait)
  }
  return {
    at: () => at,
    set: (next) => {
      at = next
      arm()
    }
  }
}
