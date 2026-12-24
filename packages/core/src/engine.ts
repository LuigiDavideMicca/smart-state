// The full engine: a value and its storage, sync or async, with expiry,
// validation and migrations, delayed writes and tabs.
import { createAlarm } from './alarm'
import {
  andThen,
  decodeStored,
  encodeEnvelope,
  envelopeOf,
  isPast,
  isPromise,
  json,
  type AsyncStorageLike,
  type Decoded,
  type MaybePromise,
  type Serializer
} from './envelope'
import { eachWatcher, isPlainObject, notifyOf, release, report, resolveNext, revive, storedKey, subscribeTo } from './keyed'
import { onClient, registry } from './registry'
import type { BindingOptions, ErrorContext, Store, StoreOptions } from './types'

/** Own writes younger than this may have crossed another tab's. */
const CROSSING_MS = 1000

export function createStore<T>(
  initial: T,
  options: StoreOptions<T>,
  storage?: AsyncStorageLike,
  key?: string,
  id?: string,
  persisted: boolean = storage !== undefined,
  listeners: Set<() => void> = new Set()
): Store<T> {
  const full = storedKey(key ?? '')
  const session = id?.startsWith('session:')
  /** on localStorage or sessionStorage: the only ones that fire events */
  const web = session || id?.startsWith('local:')
  const fresh = (): T => (store.options as BindingOptions<T>).fresh?.() ?? store.initial
  const hydratedListeners = new Set<() => void>()
  let value: T
  /** the first read of storage has started */
  let started = !storage
  /** a read has ended: what `hydrated()` reports */
  let ready = !persisted
  /**
   * Bumped by every local change and every read: an async read applies its
   * value only if nothing happened since it started, so a set made while the
   * stored value was on its way wins over it, and an older read never lands
   * on a newer one.
   */
  let epoch = 0
  /** the async read on its way, the epoch it belongs to, and how many were started */
  let reading: Promise<void> | undefined
  let readAt = 0
  let reads = 0
  /** a (re)hydration is under way: its end is announced */
  let hydrating = false
  /** updaters set while a read was on its way: run again on what it brings */
  let replay: Array<(current: T) => T> = []
  /** what storage holds */
  let raw: string | null | undefined
  let wroteAt = 0
  let expires: number | undefined
  let channel: BroadcastChannel | undefined
  /** The write on its way to an async storage, and the one due after it or after a pause. */
  let writing: Promise<void> | undefined
  let next: [tell: boolean, remove: boolean] | undefined
  let blocked = false
  /** another tab wrote while this one's write was on its way: storage knows who came last */
  let crossed = false
  /** expired while storage is asked whether another tab renewed it */
  let lapsing = false

  /** The storage of the last options: a render may make a new object each time. */
  const area = (): AsyncStorageLike => store.options.storage ?? storage!

  const notify = (): void => notifyOf(store)
  /** Tell who renders the state, though the value is the same: its status changed. */
  const ping = (): void => {
    store.listeners.forEach((listener) => listener())
    eachWatcher(store as Store<unknown>, (listener) => listener())
  }

  /**
   * Run a step that may be async and may fail, then `done`: at once when all
   * of it was sync, else when it settles (the promise returned).
   */
  const attempt = (
    step: () => MaybePromise<void>,
    context: ErrorContext,
    done: (failed: boolean, late: boolean) => void
  ): Promise<void> | undefined => {
    const fail = (error: unknown): true => (report(store.options, key, error, context), true)
    let failed = false
    try {
      const result = step()
      if (isPromise(result)) {
        return (
          result
            .then(() => false, fail)
            .then((late) => done(late, true))
            // a listener that throws: its own error, not an unhandled rejection of ours
            .catch(console.error)
        )
      }
    } catch (error) {
      failed = fail(error)
    }
    done(failed, false)
    return undefined
  }

  const canBroadcast = (): boolean => {
    const { syncTabs } = store.options
    // `true` on a custom storage means broadcast
    return (syncTabs === 'broadcast' || (syncTabs === true && !web)) && typeof BroadcastChannel !== 'undefined'
  }
  /** On `vss:<key>`, `vss:session:<key>`, or `vss:<name>:<key>` for a named storage. */
  const openChannel = (): BroadcastChannel =>
    new BroadcastChannel(`vss:${session ? 'session:' : storage?.name ? `${storage.name}:` : ''}${full}`)

  const debounce = createAlarm(() => write())
  const expiry = createAlarm(() => lapse())
  const track = (at: number | undefined): void => {
    expires = at
    // no timer in a store nothing has subscribed to (a render that never
    // commits, a server's request)
    if (store.live) expiry.set(at && at + 1)
  }
  /** Its time has passed: back to the initial value, unless another tab renewed it. */
  const lapse = (quiet?: boolean): void => {
    const before = value
    if (storage && !debounce.at() && !store.busy()) read(false, undefined, quiet)
    if (!isPast(expires)) {
      // the caller has the renewed value, the others do not
      if (quiet && value !== before) queueMicrotask(notify)
      return
    }
    track(undefined)
    value = fresh()
    // an async storage was asked just now: its answer decides
    if (reading && readAt === epoch) {
      lapsing = true
      raw = undefined
    } else epoch++
    const at = epoch
    const tell = (): void => {
      if (!lapsing) store.options.onExpire?.()
      notify()
      // the dead entry goes too, not left behind for the next read; not if
      // something was set meanwhile
      if (!lapsing && at === epoch && raw !== null) write(false, true)
    }
    // found by whoever reads the value: the others hear of it once this render is over
    if (!quiet) tell()
    else if (onClient()) queueMicrotask(tell)
  }

  /** Take what storage or another tab holds; whether the value changed. `kept`: the same as before, renewed. */
  const land = (text: string | null, decoded: Decoded<T> | undefined, first: boolean | undefined): boolean => {
    const live = decoded?.valid
    let result = live ? (decoded.value as T) : fresh()
    const { partialize, mergeDefaults = partialize?.merge ?? !!partialize } = store.options
    if (live && result !== value && mergeDefaults && isPlainObject(result) && isPlainObject(store.initial)) {
      result = mergeDefaults === true ? { ...fresh(), ...result } : mergeDefaults(result, fresh())
    }
    // Storage now holds what another tab wrote: a pending debounced write of
    // the value it replaces must not land on top of it.
    debounce.set()
    next = undefined
    if (writing) crossed = true
    raw = text
    // renewed: it has not expired after all
    if (live) lapsing = false
    const early = replay
    // an updater is an update: it starts the ttl again
    track(live && early.length === 0 ? decoded.expires : undefined)
    replay = []
    result = early.reduce((current, update) => update(current), result)
    const changed = !Object.is(result, value)
    value = result
    const dead = decoded && isPast(decoded.expires)
    if (dead && !lapsing) store.options.onExpire?.()
    // An upgraded shape is stored once, so the next load does not migrate
    // again; not broadcast: other tabs migrate on their own.
    if (early.length > 0) write()
    else if (onClient() && (dead || (first && decoded?.migrated))) write(false, dead)
    return changed
  }

  /**
   * Read storage, or take `heard` from another tab, through the decode
   * pipeline. All sync: applied now. Any async step: applied when it settles,
   * unless something happened since. `quiet`: the caller is reading the value.
   */
  const read = (first?: boolean, heard?: string | null, quiet?: boolean): void => {
    const mine = (readAt = ++epoch)
    const nth = ++reads
    let changed = false
    started = true
    hydrating ||= !!first && persisted
    const done = (_failed: boolean, late: boolean): void => {
      // a newer read is on its way, or the store started over
      const latest = nth === reads
      const arrived = latest && hydrating
      if (arrived) {
        hydrating = false
        ready = true
      }
      if (changed && (late || !quiet)) notify()
      if (!latest) return
      reading = undefined
      if (lapsing) {
        lapsing = false
        store.options.onExpire?.()
      }
      // the read failed: what updaters made of the initial value stays
      if (replay.length > 0) {
        replay = []
        track(undefined)
        write()
      }
      if (arrived) {
        hydratedListeners.forEach((listener) => listener())
        // a sync read was seen by whoever asked for the value
        if (late && !changed) ping()
      }
      if (late) release(store as Store<unknown>)
    }
    reading = attempt(
      () =>
        andThen(heard === undefined ? area().getItem(full) : heard, (text) => {
          const apply = (decoded?: Decoded<T>): void => {
            if (mine !== epoch) return
            changed = land(text, decoded, first)
            if (!session || heard === undefined) return
            // sessionStorage is per tab: this one's gets the value too, now or after a pause
            if (registry.held && text !== null) next = [false, false]
            else void (text === null ? storage!.removeItem(full) : storage!.setItem(full, text))
          }
          if (text === raw && !debounce.at() && !next) return replay.length > 0 && text === null ? apply() : undefined
          if (text === null) return apply()
          // the value this tab holds, renewed by another: nothing to decode
          const ours = raw && !debounce.at() && !writing && !next && replay.length === 0 && envelopeOf(raw)
          const theirs = ours && envelopeOf(text)
          if (theirs && theirs.value === ours.value && theirs.v === ours.v && !isPast(theirs.expires)) {
            return apply({ value, expires: theirs.expires, valid: true })
          }
          return andThen(decodeStored(text, store.options, key!), apply)
        }),
      ready ? 'sync' : 'read',
      done
    )
  }

  const encode = (current: T): MaybePromise<string> => {
    const { serializer = json as Serializer<T>, partialize } = store.options
    return serializer.write(partialize ? (partialize(current) as T) : current)
  }

  /**
   * Write the current value. One write at a time: one asked for while another
   * is on its way runs after it, with the value current then, so the last
   * value always lands last; the latest request wins, a set or a removal.
   */
  const write = (tell = true, remove = false): void => {
    debounce.set()
    if (!storage || key === undefined) return
    // a removal goes through a pause: refusing consent deletes now
    if ((registry.held && !remove) || writing) {
      next = [tell || !!next?.[0], remove]
      return
    }
    next = undefined
    const to = area()
    const { ttl, version, writeDebounce } = store.options
    if (ttl !== undefined && !remove && expires === undefined) track(Date.now() + ttl)
    writing = attempt(
      () =>
        andThen(remove || value === undefined ? null : encode(value), (written) => {
          const text = written === null ? null : encodeEnvelope(written, ttl === undefined ? undefined : expires, version)
          // a removal is always made: something this tab did not hear may have written
          if (text === raw && !remove) return
          return andThen(text === null ? to.removeItem(full) : to.setItem(full, text), () => {
            raw = text
            wroteAt = Date.now()
            if (!tell || !onClient() || !canBroadcast()) return
            // nobody listens in this tab (a by-key write to a freed key): the
            // other tabs still hear it, through a channel of the moment
            const through = channel ?? openChannel()
            through.postMessage(text)
            if (!channel) through.close()
          })
        }),
      'write',
      (failed, late) => {
        writing = undefined
        if (blocked !== failed) {
          blocked = failed
          ping()
        }
        if (!late) return
        if (next) write(...next)
        else if (crossed) {
          raw = undefined
          read()
        }
        crossed = false
        release(store as Store<unknown>)
      }
    )
    if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production' && writing && writeDebounce !== undefined && !warned) {
      warned = true
      console.warn(`[smart-state] "${key}": writeDebounce on async storage - a write pending at pagehide may not land`)
    }
  }
  let warned = false

  /** The value changed here: write it now or when it is due, and tell everyone. */
  const change = (result: T, silent?: boolean): void => {
    const { ttl, writeDebounce: wait } = store.options
    epoch++
    replay = []
    value = result
    track(ttl === undefined ? undefined : Date.now() + ttl)
    const due = typeof wait === 'function' ? wait(wroteAt) : wait === undefined ? 0 : Date.now() + wait
    // freed: nobody is left to wait for
    if (!store.asleep && (due > Date.now() || wait === 0)) debounce.set(due)
    else write()
    if (!silent) notify()
  }

  /** Back to the initial value, and what storage gets for it. */
  const back = (remove: boolean): void => {
    store.get()
    epoch++
    replay = []
    value = fresh()
    const { ttl } = store.options
    track(ttl === undefined || remove ? undefined : Date.now() + ttl)
    // through the queue: a write still on its way must not land after a removal
    write(true, remove)
    notify()
  }

  const store: Store<T> = {
    initial,
    options,
    key,
    id,
    listeners,
    raw: () => raw,
    get: () => {
      revive(store)
      if (!started) read(true, undefined, true)
      if (isPast(expires)) lapse(true)
      return value
    },
    touch: () => {
      revive(store)
      change(value)
    },
    set: (to) => {
      const current = store.get()
      const result = resolveNext(to, current)
      const same = Object.is(result, current)
      // before the stored value has arrived, an updater works on what is there
      // for now, and again on the stored value when it comes
      if (typeof to === 'function' && reading && readAt === epoch) {
        replay.push(to as (current: T) => T)
        value = result
        if (!same) notify()
        return
      }
      // the same value is still a choice the user made while the stored one is
      // on its way, and with a ttl every write renews it
      if (!same || !ready || store.options.ttl !== undefined) change(result, same)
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
          store.get()
          if (ready) resolve()
          else hydratedListeners.add(resolve as () => void)
        }),
      persistent: () => !!storage && !blocked && onClient(),
      rehydrate: async () => {
        if (!storage) return
        revive(store)
        read(true)
        await reading
      }
    },
    subscribe: (listener) => subscribeTo(store, listener),
    sync: () => {
      const wanted = store.live && storage && canBroadcast()
      if (wanted && !channel) {
        channel = openChannel()
        channel.onmessage = (event: MessageEvent) => {
          hear(event.data as string | null)
        }
        // what was written while the channel was closed
        if (started && !store.busy() && !debounce.at()) read()
      } else if (!wanted && channel) {
        channel.close()
        channel = undefined
      }
    },
    flush: async () => {
      if (debounce.at()) write()
      while (writing || (reading && replay.length > 0)) await (writing ?? reading)
    },
    busy: () => !!(reading || writing || next),
    release: () => {
      if (next && !writing) write(...next)
    },
    dispose: () => {
      debounce.set()
      expiry.set()
      channel?.close()
      channel = undefined
    },
    wake: (forget) => {
      if (forget) {
        epoch++
        reads++
        hydrating = false
        reading = next = raw = undefined
        lapsing = crossed = false
        replay = []
        started = !storage
        ready = !persisted
        value = fresh()
        track(undefined)
      } else {
        track(expires)
        if (started && storage && !debounce.at() && !store.busy()) read()
      }
    },
    heard: (text) => {
      if (store.options.syncTabs && !canBroadcast()) hear(text)
    }
  }
  const hear = (text: string | null): void => {
    read(false, text)
    // Two tabs that wrote at once hear each other's value: one of them now
    // shows what the other's write replaced. Storage knows which came last.
    if (!session && Date.now() - wroteAt < CROSSING_MS) {
      wroteAt = 0
      setTimeout(() => store.live && store.wake(), 100)
    }
  }
  value = fresh()
  return store
}
