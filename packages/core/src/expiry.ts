// `ttl`: a timer that survives long waits and costs nothing per keystroke.
import { onClient } from './registry'

/** What a store lends to its expiry. */
export interface ExpiryHost {
  /** Storage may hold a renewal another tab wrote: take it; true when it did. */
  renewed: () => boolean
  /** Back to the initial value, the dead entry removed, everyone told. */
  lapse: () => void
}

export interface Expiry {
  /** Milliseconds since the epoch, undefined: never. */
  at: number | undefined
  track: (expires: number | undefined) => void
  /** Stop the timer, keep `at`. */
  stop: () => void
}

export const createExpiry = ({ renewed, lapse }: ExpiryHost): Expiry => {
  let timer: ReturnType<typeof setTimeout> | undefined
  /** When the pending timer fires (undefined: none pending). */
  let armed: number | undefined
  const self: Expiry = {
    at: undefined,
    track: (expires) => {
      self.at = expires
      // A pending timer firing before the new expiry stays: it re-arms
      // itself, so a write per keystroke doesn't cost a clearTimeout + setTimeout.
      if (expires !== undefined && armed !== undefined && armed <= expires + 1) return
      self.stop()
      // on the server a store lives for one request: no timer outlives it
      if (expires === undefined || !onClient()) return
      // setTimeout fires at once past ~24.8 days: wait in steps and re-arm.
      const delay = Math.min(Math.max(expires - Date.now(), 0) + 1, 2 ** 31 - 1)
      armed = Date.now() + delay
      timer = setTimeout(() => {
        armed = undefined
        if (self.at === undefined) return
        if (Date.now() <= self.at) return self.track(self.at)
        if (!renewed()) lapse()
      }, delay)
    },
    stop: () => {
      clearTimeout(timer)
      armed = undefined
    }
  }
  return self
}
