// The full engine: a value and its storage, sync or async, with expiry,
// validation and migrations, delayed writes, tabs, and pauses.
import {
  andThen,
  decodeStored,
  encodeEnvelope,
  envelopeOf,
  isPromise,
  json,
  type AsyncStorageLike,
  type Decoded,
  type MaybePromise,
  type Serializer
} from './envelope'
import { createDelay, type Delay } from './delay'
import { createExpiry, type Expiry } from './expiry'
import { eachWatcher, isPlainObject, release, report, resolveNext, routed, storedKey, subscribeTo } from './keyed'
import { onClient, registry } from './registry'
import type { BindingOptions, ErrorContext, PersistOptions, Store, StoreOptions } from './types'

const { stores, changes } = registry

/** Own writes younger than this may have crossed another tab's. */
const CROSSING_MS = 1000

export function createStore<T>(
  initial: T,
  options: StoreOptions<T>,
  storage?: AsyncStorageLike,
  key?: string,
  signature?: string,
  id?: string,
  persisted: boolean = storage !== undefined
): Store<T> {
  const full = key === undefined ? '' : storedKey(key)
  const session = id !== undefined && id.startsWith('session:')
  const fresh = (): T => (options as BindingOptions<T>).fresh?.() ?? initial
  let value = fresh()
  /** the first read of storage has started */
  let started = !storage
  /** a read has ended: what `hydrated()` reports */
  let ready = !persisted
  const hydratedListeners = new Set<() => void>()
  /**
   * Bumped by every local change and every read: an async read applies its
   * value only if nothing happened since it started, so a set made while the
   * stored value was on its way wins over it, and an older read never lands
   * on a newer one.
   */
  let epoch = 0
  /** the epoch of the async read on its way */
  let reading: number | undefined
  let pending: Promise<void> | undefined
  /** updaters set while a read was on its way: run again on what it brings */
  let replay: Array<(current: T) => T> | undefined
  let lastWritten: string | null | undefined
  let wroteAt = 0
  let checking: ReturnType<typeof setTimeout> | undefined
  let expiry: Expiry | undefined
  let delay: Delay | undefined
  let channel: BroadcastChannel | undefined
  let unwatch: (() => void) | undefined
  let announced = false
  /** The write in flight on an async storage or serializer, and whether another is due after it. */
  let inFlight: Promise<void> | undefined
  let queued: [broadcast: boolean, remove: boolean] | undefined
  let paused = false
  /** the write a pause holds back */
  let held: [broadcast: boolean, remove: boolean] | undefined
  let blocked = false
  let debounceWarned = false

  const onError = (error: unknown, context: ErrorContext): void => report(store.options, key, error, context)

  /** The sync mode in effect: `true` on a custom storage means broadcast. */
  const syncMode = (): PersistOptions<T>['syncTabs'] => {
    const mode = store.options.syncTabs
    return mode === true && id !== undefined && !/^(local|session):/.test(id) ? 'broadcast' : mode
  }

  const canBroadcast = (): boolean =>
    syncMode() === 'broadcast' && typeof BroadcastChannel !== 'undefined'

  /** `vss:<key>`, `vss:session:<key>`, or `vss:<name>:<key>` for a named storage. */
  const channelName = (): string => `vss:${session ? 'session:' : storage?.name ? `${storage.name}:` : ''}${full}`

  const ping = (): void => {
    store.listeners.forEach((listener) => listener())
    eachWatcher(store as Store<unknown>, (listener) => listener())
  }
  const notify = (): void => {
    ping()
    if (key !== undefined && changes.size > 0) changes.forEach((listener) => listener(key, value))
  }

  /**
   * A read has ended. `late`: it ended later than the read that started it
   * (async), so bindings that render the hydration status are told to re-read
   * it; a sync read was seen by whoever asked for the value.
   */
  const markReady = (late = false): void => {
    if (!persisted) return
    ready = true
    hydratedListeners.forEach((listener) => listener())
    if (late) ping()
  }

  const setBlocked = (next: boolean): void => {
    if (blocked === next) return
    blocked = next
    ping()
  }

  const track = (expires: number | undefined): void => {
    if (expires === undefined && !expiry) return
    expiry ??= createExpiry({
      renewed: () => {
        if (!storage || delay?.pending() || inFlight) return false
        try {
          const raw = storage.getItem(full)
          if (isPromise(raw) || raw === null || raw === lastWritten) return false
          if (load(raw, 'sync')) notify()
        } catch (error) {
          onError(error, 'read')
        }
        return expiry!.at !== undefined && Date.now() <= expiry!.at
      },
      lapse
    })
    expiry.track(expires)
  }

  /** Back to the initial value; storage and listeners are told by `lapsed`. */
  const expire = (): void => {
    expiry!.track(undefined)
    epoch++
    value = fresh()
  }
  const lapsed = (): void => {
    store.options.onExpire?.()
    notify()
    // the dead entry goes too, not left behind for the next read; other tabs
    // expire it on their own
    if (lastWritten !== null) writeNow(false, true)
  }
  const lapse = (): void => {
    expire()
    lapsed()
  }

  /** What updaters set early have added is written once there is a value under it. */
  const settleReplay = (): void => {
    if (!replay) return
    replay = undefined
    writeNow()
  }

  /**
   * Apply a decoded value read from storage or another tab; returns whether
   * the value changed. `mirror`: also store it here (sessionStorage is per tab).
   */
  const apply = (raw: string | null, decoded: Decoded<T> | undefined, context: 'read' | 'sync', mirror?: boolean): boolean => {
    if (decoded?.rejected) {
      onError(decoded.rejected, context)
      settleReplay()
      return false
    }
    const live = decoded && !decoded.expired && !decoded.discarded
    let next = live ? (decoded.value as T) : fresh()
    if (live) {
      const { partialize, mergeDefaults = partialize?.merge ?? partialize !== undefined } = store.options
      if (mergeDefaults && isPlainObject(next) && isPlainObject(initial)) {
        next = mergeDefaults === true ? { ...fresh(), ...next } : mergeDefaults(next, fresh())
      }
    }
    if (mirror && storage) {
      try {
        if (raw === null) storage.removeItem(full)
        else storage.setItem(full, raw)
      } catch (error) {
        onError(error, 'write')
      }
    }
    // Storage now holds what another tab wrote: a pending debounced write of
    // the value it replaces must not land on top of it.
    delay?.cancel()
    lastWritten = raw
    track(live ? decoded.expires : undefined)
    const early = replay
    replay = undefined
    if (early) next = early.reduce((current, update) => update(current), next)
    const changed = !Object.is(next, value)
    value = next
    if (decoded?.expired) {
      store.options.onExpire?.()
      if (onClient() || !persisted) {
        if (!early) writeNow(false, true)
      }
    }
    // Store the upgraded shape once, so the next load does not migrate again.
    // Not broadcast: other tabs migrate on their own.
    if (early) writeNow()
    else if (live && decoded.migrated && context === 'read' && onClient()) writeNow(false)
    return changed
  }

  /** Another tab wrote the value this one holds, with a later expiry: nothing to decode. */
  const renewal = (raw: string | null): boolean => {
    if (raw === null || !lastWritten || replay || delay?.pending() || inFlight) return false
    const theirs = envelopeOf(raw)
    const ours = theirs && envelopeOf(lastWritten)
    if (!ours || theirs.value !== ours.value || theirs.v !== ours.v || Date.now() > (theirs.expires ?? Infinity)) return false
    lastWritten = raw
    track(theirs.expires)
    return true
  }

  /**
   * Read a raw value (or a promise of one) through the decode pipeline and
   * apply it. Sync all the way: applied now, returns whether it changed. Any
   * async step: applied when it settles (unless something happened since),
   * listeners notified then; returns false now and the settled promise in
   * `pending`.
   */
  const load = (raw: MaybePromise<string | null>, context: 'read' | 'sync', mirror?: boolean): boolean => {
    const mine = ++epoch
    let text: string | null = null
    const land = (decoded: Decoded<T> | undefined): boolean => {
      if (text === null || text !== lastWritten) return apply(text, decoded, context, mirror)
      settleReplay()
      return false
    }
    let decoded: MaybePromise<Decoded<T> | undefined>
    try {
      decoded = andThen(raw, (resolved) => {
        text = resolved
        if (resolved === null || resolved === lastWritten) return undefined
        return decodeStored(resolved, store.options, key ?? '')
      })
      if (!isPromise(decoded)) {
        const changed = land(decoded)
        if (context === 'read') markReady()
        return changed
      }
    } catch (error) {
      onError(error, context)
      settleReplay()
      if (context === 'read') markReady()
      return false
    }
    reading = mine
    pending = decoded
      .then((result) => {
        if (mine === epoch && land(result)) notify()
      })
      .catch((error: unknown) => {
        if (mine !== epoch) return
        onError(error, context)
        settleReplay()
      })
      .then(() => {
        if (reading === mine) reading = undefined
        if (context === 'read') markReady(true)
      })
      // a listener that throws: its own error, not an unhandled rejection of ours
      .catch((error: unknown) => console.error(error))
      .then(() => release(store as Store<unknown>))
    return false
  }

  const readStorage = (context: 'read' | 'sync'): boolean => {
    try {
      return load(storage!.getItem(full), context)
    } catch (error) {
      onError(error, context)
      if (context === 'read') markReady()
      return false
    }
  }

  const encode = (current: T): MaybePromise<string> => {
    const { serializer = json as Serializer<T>, ttl, version, partialize } = store.options
    if (ttl !== undefined && expiry?.at === undefined) track(Date.now() + ttl)
    const expires = ttl === undefined ? undefined : expiry?.at
    return andThen(serializer.write(partialize ? (partialize(current) as T) : current), (written) =>
      encodeEnvelope(written, expires, version)
    )
  }

  /** Put a raw value (null: remove) in storage now; a promise if storage or serializer is async. */
  const persist = (raw: MaybePromise<string | null>, tell: boolean): MaybePromise<void> =>
    andThen(raw, (text) => {
      if (text === lastWritten) return
      return andThen(text === null ? storage!.removeItem(full) : storage!.setItem(full, text), () => {
        lastWritten = text
        wroteAt = Date.now()
        setBlocked(false)
        if (!tell || !onClient() || !canBroadcast()) return
        // nobody listens in this tab (a by-key write to a freed key): the
        // other tabs still hear it, through a channel of the moment
        const through = channel ?? new BroadcastChannel(channelName())
        through.postMessage(text)
        if (!channel) through.close()
      })
    })

  const writeFailed = (error: unknown): void => {
    onError(error, 'write')
    setBlocked(true)
  }

  /**
   * Write the current value. One write in flight at a time: a write asked
   * for while one is on its way runs after it, with the value current then,
   * so the last value always lands last.
   */
  const writeNow = (tell = true, remove = false): void => {
    if (!storage || key === undefined) return
    if (paused || registry.held) return void (held = [tell || (held?.[0] ?? false), remove])
    // the latest request wins: a set after a clear writes, a clear after a set removes
    if (inFlight) return void (queued = [tell || (queued?.[0] ?? false), remove])
    try {
      const done = persist(remove || value === undefined ? null : encode(value), tell)
      if (!isPromise(done)) return
      if (
        typeof process !== 'undefined' &&
        process.env.NODE_ENV !== 'production' &&
        store.options.writeDebounce !== undefined &&
        !debounceWarned
      ) {
        debounceWarned = true
        console.warn(`[smart-state] "${key}": writeDebounce on async storage - a write pending at pagehide may not land`)
      }
      inFlight = done.catch(writeFailed).then(() => {
        inFlight = undefined
        const next = queued
        queued = undefined
        if (next) writeNow(...next)
        else release(store as Store<unknown>)
      })
    } catch (error) {
      writeFailed(error)
    }
  }
  const unhold = (): void => {
    const write = held
    held = undefined
    if (write) writeNow(...write)
  }

  /**
   * Whether storage already holds the current value, the envelope's expiry
   * aside (false when that cannot be told now: an async serializer).
   */
  const unchanged = (): boolean => {
    if (!storage || lastWritten === undefined) return false
    try {
      const { serializer = json as Serializer<T>, partialize } = store.options
      const written = serializer.write(partialize ? (partialize(value) as T) : value)
      if (isPromise(written)) return false
      // nothing stored: unchanged while the value is still the defaults
      if (lastWritten === null) return value === undefined || serializer.write(fresh()) === written
      return (envelopeOf(lastWritten)?.value ?? lastWritten) === written
    } catch {
      return false
    }
  }

  /** The value changed here: write it now or when it is due, and tell everyone. */
  const changed = (next: T, silent?: boolean): void => {
    const { ttl, writeDebounce, writeThrottle } = store.options
    epoch++
    replay = undefined
    value = next
    track(ttl === undefined ? undefined : Date.now() + ttl)
    if (writeDebounce !== undefined || writeThrottle !== undefined) delay ??= createDelay(writeNow)
    if (!delay?.schedule(writeDebounce, writeThrottle)) {
      delay?.cancel()
      writeNow()
    }
    if (!silent) notify()
  }

  /** What another tab wrote. */
  const heard = (raw: string | null, mirror?: boolean): void => {
    if (!renewal(raw) && load(raw, 'sync', mirror)) notify()
    // Two tabs that wrote at once hear each other's value: one of them now
    // shows what the other's write replaced. Storage knows which came last.
    if (session || checking !== undefined || Date.now() - wroteAt > CROSSING_MS) return
    checking = setTimeout(() => {
      checking = undefined
      if (stores.get(id!) === store && storage && !store.busy() && readStorage('sync')) notify()
    }, 100)
  }

  const watchers = (): number => {
    let count = 0
    eachWatcher(store as Store<unknown>, () => count++)
    return count
  }

  /** Back to the initial value, and what storage gets for it. */
  const back = (remove: boolean): void => {
    store.get()
    delay?.cancel()
    epoch++
    replay = undefined
    value = fresh()
    const { ttl } = store.options
    track(ttl === undefined || remove ? undefined : Date.now() + ttl)
    // through the queue: a write still on its way must not land after a removal
    writeNow(true, remove)
    notify()
  }

  const store: Store<T> = routed({
    forward: undefined,
    initial,
    key,
    options,
    signature,
    id,
    listeners: new Set(),
    get: () => {
      if (!started) {
        started = true
        readStorage('read')
      }
      // read past its time before the timer fired (a throttled tab): the
      // value is right now, everyone else hears of it once this render is over
      if (expiry?.at !== undefined && Date.now() > expiry.at) {
        expire()
        if (onClient()) queueMicrotask(lapsed)
      }
      return value
    },
    touch: (onlyIfChanged) => {
      if (onlyIfChanged && !delay?.pending() && unchanged()) return
      changed(value)
    },
    set: (next) => {
      const current = store.get()
      // before the stored value has arrived, an updater works on what is there
      // for now, and again on the stored value when it comes
      if (typeof next === 'function' && reading !== undefined && reading === epoch) {
        ;(replay ??= []).push(next as (current: T) => T)
        value = (next as (current: T) => T)(current)
        if (!Object.is(value, current)) notify()
        return
      }
      const resolved = resolveNext(next, current)
      // the same value is still a choice the user made while the stored one is
      // on its way, and with a ttl every write renews it
      const same = Object.is(resolved, value)
      if (same && ready && store.options.ttl === undefined) return
      changed(resolved, same)
    },
    controls: {
      reset: () => back(false),
      clear: () => back(true),
      flush: () => store.flush(),
      hydrated: () => ready,
      onHydrated: (listener) => {
        hydratedListeners.add(listener)
        if (ready && persisted) queueMicrotask(() => hydratedListeners.has(listener) && listener())
        return () => hydratedListeners.delete(listener)
      },
      whenHydrated: () =>
        new Promise((resolve) => {
          if (store.controls.hydrated()) return resolve()
          const remove = store.controls.onHydrated(() => (remove(), resolve()))
          store.get()
        }),
      persistent: () => storage !== undefined && !blocked && onClient(),
      pause: () => {
        paused = true
        if (delay?.cancel()) writeNow()
      },
      resume: () => {
        paused = false
        unhold()
        release(store as Store<unknown>)
      },
      rehydrate: async () => {
        if (!storage || key === undefined) return
        started = true
        pending = undefined
        if (readStorage('read')) notify()
        if (pending) await pending
      }
    },
    subscribe: (listener) => subscribeTo(store, listener),
    sync: () => {
      if (store.listeners.size > 0 && !announced) {
        announced = true
        eachWatcher(store as Store<unknown>, (listener) => listener())
      }
      const used = onClient() && storage !== undefined && key !== undefined && store.listeners.size + watchers() > 0
      if (used && !unwatch && storage.watch) {
        unwatch = storage.watch((changedKey) => {
          if ((changedKey === null || changedKey === full) && readStorage('sync')) notify()
        })
      } else if (!used && unwatch) {
        unwatch()
        unwatch = undefined
      }
      const wanted = used && canBroadcast()
      if (wanted && !channel) {
        // sessionStorage gets its own channel: a localStorage store on the same
        // key must not hear it.
        channel = new BroadcastChannel(channelName())
        channel.onmessage = (event: MessageEvent) => heard(event.data as string | null, session)
        if (started && !store.busy() && !delay?.pending() && readStorage('sync')) notify()
      } else if (!wanted && channel) {
        channel.close()
        channel = undefined
      }
    },
    flush: async () => {
      if (delay?.cancel()) writeNow()
      for (;;) {
        if (replay && pending) await pending
        else if (inFlight) await inFlight
        else return
      }
    },
    busy: () => reading !== undefined || inFlight !== undefined || held !== undefined,
    release: () => {
      if (!paused) unhold()
    },
    dispose: () => {
      delay?.cancel()
      queued = held = replay = undefined
      epoch++
      store.listeners.clear()
      channel?.close()
      unwatch?.()
      channel = unwatch = undefined
      store.sleep()
    },
    sleep: () => {
      expiry?.stop()
      clearTimeout(checking)
      checking = undefined
    },
    wake: () => {
      track(expiry?.at)
      if (!started || !storage || delay?.pending() || store.busy()) return
      if (readStorage('sync')) notify()
    },
    onStorage: (raw) => {
      if (syncMode() && !canBroadcast()) heard(raw)
    }
  })

  return store
}
