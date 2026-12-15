// The framework-free engine of smart-state: one store per storage and key in
// this tab, shared by every user of the key, freed when the last one leaves.
// React, Solid, Svelte and the vanilla API are thin bindings over it.
import {
  decodeStored,
  encodeEnvelope,
  isEnvelope,
  isPromise,
  json,
  andThen,
  type AsyncStorageLike,
  type DecodeOptions,
  type Decoded,
  type MaybePromise,
  type Serializer
} from './envelope'
import { channelName, forgetPeers, peersOf, type Peer, type PeerMessage } from './tab'

type StorageType = 'local' | 'session'

/**
 * Augment this interface to get fully typed keys in `getSmartState`,
 * `setSmartState`, `subscribeSmartState`, `readSmartCookie` and the adapters'
 * selectors. Every adapter re-exports it, so augment the package you import:
 *
 * ```ts
 * declare module '@smart-state/react' {
 *   interface SmartStateRegistry { theme: 'light' | 'dark' }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SmartStateRegistry {}

/** A key of `SmartStateRegistry`. */
export type RegistryKey = keyof SmartStateRegistry & string

export type ErrorContext = 'read' | 'write' | 'sync'

interface CommonOptions {
  /** Called instead of `console.warn` when reading, writing or syncing fails. */
  onError?: (error: unknown, context: ErrorContext) => void
}

export interface PersistOptions<T> extends CommonOptions, DecodeOptions<T> {
  /** Persist the value to web storage. */
  persist: true
  /** Storage key — required with `persist`, enforced at the type level. */
  storageKey: string
  /** `local` (default) or `session`. `storage`-event sync only works with `local`. */
  storageType?: StorageType
  /**
   * Custom storage backend, sync or async (IndexedDB, AsyncStorage…); takes
   * precedence over `storageType`. With an async one the value arrives after
   * the first read: see `hydrated()` / `onHydrated()`.
   */
  storage?: AsyncStorageLike
  /**
   * Keep the value in sync across browser tabs. `'storage'` uses the
   * `storage` event (localStorage only); `'broadcast'` uses a BroadcastChannel
   * (`vss:<key>`, `vss:session:<key>` for sessionStorage), which also covers
   * sessionStorage and custom storage, and falls back to the `storage` event
   * where BroadcastChannel is unavailable. `true` is `'storage'`, or
   * `'broadcast'` with a custom `storage` (IndexedDB fires no storage event).
   */
  syncTabs?: boolean | 'storage' | 'broadcast'
  /**
   * Milliseconds a persisted value stays fresh, counted from its last write
   * (every write renews it; reads don't). Expired values fall back to the
   * initial value, in memory too.
   */
  ttl?: number
  /** Debounce storage writes by this many ms; pending writes flush when the page is hidden. */
  writeDebounce?: number
  /**
   * When both the stored and the initial value are plain objects, merge the
   * stored one over the defaults: `true` = shallow `{ ...defaults, ...stored }`,
   * or a custom merge function. Runs after `parse`/`schema`/`migrate`.
   */
  mergeDefaults?: boolean | ((stored: T, defaults: T) => T)
  /**
   * Persist only part of the value: what it returns is written, and read
   * back over the initial value (`mergeDefaults` defaults to true with it).
   */
  partialize?: (value: T) => Partial<T>
}

export interface EphemeralOptions extends CommonOptions {
  persist?: false
}

export type SmartStateOptions<T> = PersistOptions<T> | EphemeralOptions

export type SetSmartState<T> = (next: T | ((current: T) => T)) => void

export interface SmartStateControls {
  /** Back to the initial value (persisted too, when persistence is on). */
  reset: () => void
  /** Remove the persisted entry and go back to the initial value. */
  clear: () => void
  /**
   * Write a pending debounced value to storage now; resolves when every
   * write has landed (at once with a sync storage).
   */
  flush: () => Promise<void>
  /**
   * Whether the stored value has been read: true after the first read with
   * a sync storage, after the stored value arrived with an async one (or an
   * async serializer, schema or migration), and from the start without
   * persistence. Never on the server, where nothing is read.
   */
  hydrated: () => boolean
  /**
   * Called each time a (re)hydration ends, the first included; called at
   * once (in a microtask) if it already ended. Returns the remover.
   */
  onHydrated: (listener: () => void) => () => void
  /** Read storage again; resolves once the value read is applied. */
  rehydrate: () => Promise<void>
}

/**
 * A store as framework bindings see it: a value, a setter, the controls and a
 * subscription. `subscribe` counts users: when the last one unsubscribes, a
 * pending write is flushed and a keyed store is freed from memory.
 */
export interface SmartStore<T> {
  readonly initial: T
  readonly get: () => T
  readonly set: SetSmartState<T>
  readonly controls: SmartStateControls
  /** Listen to changes; returns the unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void
  /**
   * Persist and announce the current value as `set` would, though it is the
   * same object: for a binding whose state is mutated in place (Vue).
   */
  readonly touch: (onlyIfChanged?: boolean) => void
}

/**
 * Options only bindings pass: `fresh` gives a new copy of the initial value
 * wherever the store would hand out the initial value itself, for bindings
 * whose state is mutated in place and must never alias the defaults.
 */
export interface BindingOptions<T> {
  fresh?: () => T
}

type StoreOptions<T> = Omit<Partial<PersistOptions<T>>, 'persist'>


interface Store<T> extends SmartStore<T> {
  readonly key: string | undefined
  options: StoreOptions<T>
  readonly listeners: Set<() => void>
  readonly sync: () => void
  readonly flush: () => Promise<void>
  readonly onStorage: (event: StorageEvent) => void
  readonly signature: string | undefined
  /** `storeId`, keyed stores only. */
  readonly id: string | undefined
  /** Stop timers of a store no longer registered (see `release`). */
  readonly pause: () => void
  /** Re-arm a paused store and catch up with storage. */
  readonly resume: () => void
  /** Drop everything: timers, channel, listeners (`resetStores`). */
  readonly dispose: () => void
  /** Set when a paused store was replaced by a newer one for the same id. */
  forward?: Store<T>
  warned?: boolean
}

/** Whether this runs in a browser (or a DOM test environment). */
export const isClient: boolean = typeof window !== 'undefined'

// Development checks are written inline as
// `typeof process !== 'undefined' && process.env.NODE_ENV !== 'production'`:
// bundlers replace NODE_ENV and drop them from production builds, and an
// unbundled browser without `process` skips them.

const stores = new Map<string, Store<unknown>>()
const primary = new Map<string, Store<unknown>>()
const watchers = new Map<string, Set<() => void>>()
/**
 * Options and initial value of keyed stores freed from memory, to read or
 * write their key later. The most recently freed keys only: ever-changing
 * keys (`todo:${id}`) would otherwise grow it for the life of the page. A key
 * that falls out is as if never used: by-key calls no-op until it is used again.
 */
const remembered = new Map<string, { options: PersistOptions<unknown>; initial: unknown }>()
const REMEMBERED_KEYS = 256

const remember = (key: string, options: PersistOptions<unknown>, initial: unknown): void => {
  remembered.delete(key)
  remembered.set(key, { options, initial })
  if (remembered.size > REMEMBERED_KEYS) remembered.delete(remembered.keys().next().value!)
}

/** Listeners of every keyed change in this tab (devtools). */
const changeListeners = new Set<(key: string, value: unknown) => void>()

/** Listen to every change of every keyed state in this tab; returns the remover. */
export const onAnyChange = (listener: (key: string, value: unknown) => void): (() => void) => {
  changeListeners.add(listener)
  return () => changeListeners.delete(listener)
}

const resolveNext = <T>(next: T | ((current: T) => T), current: T): T =>
  typeof next === 'function' ? (next as (current: T) => T)(current) : next

/** The initial value, calling a lazy initializer. */
export const resolveInitial = <T>(initial: T | (() => T)): T =>
  typeof initial === 'function' ? (initial as () => T)() : initial

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const proto: unknown = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

const watchersOf = (key: string): Set<() => void> => {
  let set = watchers.get(key)
  if (!set) watchers.set(key, (set = new Set()))
  return set
}

/** The persistence options, when persistence is on. */
export const persistOf = <T>(options: SmartStateOptions<T>): PersistOptions<T> | undefined =>
  options.persist === true ? options : undefined

function createStore<T>(
  initial: T,
  options: StoreOptions<T>,
  storage?: AsyncStorageLike,
  key?: string,
  signature?: string,
  id?: string,
  persisted = storage !== undefined
): Store<T> {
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
  let lastWritten: string | null | undefined
  let expiresAt: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let expiryTimer: ReturnType<typeof setTimeout> | undefined
  /** When the pending expiry timer fires (undefined: none pending). */
  let armed: number | undefined
  let channel: BroadcastChannel | undefined
  let announced = false
  /** Same-tab users of the key from other engines (Vue's useState). */
  let samePeers: Set<Peer> | undefined
  /** The write in flight on an async storage or serializer, and whether another is due after it. */
  let inFlight: Promise<void> | undefined
  let queued: [broadcast: boolean, remove: boolean] | undefined
  let debounceWarned = false

  const onError = (error: unknown, context: ErrorContext): void =>
    store.options.onError
      ? store.options.onError(error, context)
      : console.warn(`[smart-state] ${context} failed${key ? ` for key "${key}"` : ''}`, error)

  /** The sync mode in effect: `true` on a custom storage means broadcast. */
  const syncMode = (): PersistOptions<T>['syncTabs'] => {
    const mode = store.options.syncTabs
    return mode === true && store.options.storage ? 'broadcast' : mode
  }

  const watched = (): Set<() => void> | undefined =>
    key !== undefined && primary.get(key) === store ? watchers.get(key) : undefined

  const notify = (): void => {
    store.listeners.forEach((listener) => listener())
    watched()?.forEach((listener) => listener())
    if (key !== undefined && changeListeners.size > 0) changeListeners.forEach((listener) => listener(key, value))
  }

  /**
   * A read has ended. `ping`: it ended later than the read that started it
   * (async), so bindings that render the hydration status are told to re-read
   * it; a sync read was seen by whoever asked for the value.
   */
  const markReady = (ping = false): void => {
    if (!persisted) return
    ready = true
    hydratedListeners.forEach((listener) => listener())
    if (!ping) return
    store.listeners.forEach((listener) => listener())
    watched()?.forEach((listener) => listener())
  }

  const tellPeers = (message: PeerMessage): void =>
    samePeers?.forEach((peer) => peer !== self && peer.receive(message))

  const disarm = (): void => {
    clearTimeout(expiryTimer)
    armed = undefined
  }

  const expire = (): void => {
    disarm()
    expiresAt = undefined
    value = fresh()
  }

  const track = (expires: number | undefined): void => {
    expiresAt = expires
    // A pending timer firing before the new expiry stays: it re-arms itself,
    // so a write per keystroke doesn't cost a clearTimeout + setTimeout.
    if (expires !== undefined && armed !== undefined && armed <= expires + 1) return
    disarm()
    // on the server a store lives for one request: no timer outlives it
    if (expires === undefined || !isClient) return
    // setTimeout fires at once past ~24.8 days: wait in steps and re-arm.
    const delay = Math.min(Math.max(expires - Date.now(), 0) + 1, 2 ** 31 - 1)
    armed = Date.now() + delay
    expiryTimer = setTimeout(() => {
      armed = undefined
      if (expiresAt === undefined) return
      if (Date.now() <= expiresAt) return track(expiresAt)
      // storage may hold a renewal another tab wrote without telling this one
      if (storage && key !== undefined && timer === undefined && !inFlight) {
        try {
          const raw = storage.getItem(key)
          if (!isPromise(raw) && raw !== null && raw !== lastWritten) {
            if (load(raw, 'sync')) notify()
            if (expiresAt !== undefined && Date.now() <= expiresAt) return
          }
        } catch (error) {
          onError(error, 'read')
        }
      }
      expire()
      notify()
      // the dead entry goes too, not left behind for the next read; other
      // tabs expire it on their own
      if (lastWritten !== null) writeNow(false, true)
    }, delay)
  }

  /**
   * Apply a decoded value read from storage or another tab; returns whether
   * the value changed. `mirror`: also store it here (sessionStorage is per tab).
   */
  const apply = (raw: string | null, decoded: Decoded<T> | undefined, context: 'read' | 'sync', mirror?: boolean): boolean => {
    let next = fresh()
    let expires: number | undefined
    let migrated = false
    if (decoded) {
      if (decoded.rejected) {
        onError(decoded.rejected, context)
        return false
      }
      if (decoded.expired && storage && key !== undefined) {
        try {
          andThen(storage.removeItem(key), () => undefined)
        } catch (error) {
          onError(error, 'write')
        }
        raw = null
      } else if (!decoded.discarded) {
        next = decoded.value as T
        expires = decoded.expires
        migrated = decoded.migrated === true
        const merge = store.options.mergeDefaults ?? (store.options.partialize ? true : undefined)
        if (merge !== undefined && merge !== false && isPlainObject(next) && isPlainObject(initial)) {
          next = merge === true ? { ...fresh(), ...next } : merge(next, fresh())
        }
      }
    }
    if (mirror && storage && key !== undefined) {
      try {
        if (raw === null) storage.removeItem(key)
        else storage.setItem(key, raw)
      } catch (error) {
        onError(error, 'write')
      }
    }
    // Storage now holds what another tab wrote: a pending debounced write of
    // the value it replaces must not land on top of it.
    clearTimeout(timer)
    timer = undefined
    lastWritten = raw
    track(expires)
    const changed = !Object.is(next, value)
    value = next
    // Store the upgraded shape once, so the next load does not migrate again.
    // Not broadcast: other tabs migrate on their own.
    if (migrated && context === 'read' && isClient) writeNow(false)
    return changed
  }

  /**
   * Read a raw value (or a promise of one) through the decode pipeline and
   * apply it. Sync all the way: applied now, returns whether it changed. Any
   * async step: applied when it settles (unless something happened since),
   * listeners notified then; returns false now and the settled promise in
   * `pending`.
   */
  let pending: Promise<void> | undefined
  /** an async read is on its way: catching up with storage would only race it */
  let reading = false
  const load = (raw: MaybePromise<string | null>, context: 'read' | 'sync', mirror?: boolean): boolean => {
    const mine = ++epoch
    const decode = (text: string | null): MaybePromise<Decoded<T> | undefined> =>
      text === null || text === lastWritten ? undefined : decodeStored(text, store.options, key ?? '')
    let decoded: MaybePromise<Decoded<T> | undefined>
    let text: MaybePromise<string | null> = raw
    try {
      decoded = andThen(raw, (resolved) => ((text = resolved), decode(resolved)))
    } catch (error) {
      onError(error, context)
      if (context === 'read') markReady()
      return false
    }
    if (!isPromise(decoded)) {
      const changed = text !== null && text === lastWritten ? false : apply(text as string | null, decoded, context, mirror)
      if (context === 'read') markReady()
      return changed
    }
    reading = true
    pending = decoded.then(
      (result) => {
        if (mine !== epoch) return
        const resolved = text as string | null
        if (resolved !== null && resolved === lastWritten) return
        if (apply(resolved, result, context, mirror)) notify()
      },
      (error: unknown) => {
        if (mine === epoch) onError(error, context)
      }
    ).finally(() => {
      reading = false
      if (context === 'read') markReady(true)
    })
    return false
  }

  const readStorage = (context: 'read' | 'sync'): boolean => {
    try {
      return load(storage!.getItem(key!), context)
    } catch (error) {
      onError(error, context)
      if (context === 'read') markReady()
      return false
    }
  }

  const encode = (current: T): MaybePromise<string> => {
    const { serializer = json as Serializer<T>, ttl, version, partialize } = store.options
    const expires = ttl === undefined ? undefined : (expiresAt ?? Date.now() + ttl)
    const kept = partialize ? (partialize(current) as T) : current
    return andThen(serializer.write(kept), (written) => encodeEnvelope(written, expires, version))
  }

  /** Put a raw value (null: remove) in storage now; a promise if storage or serializer is async. */
  const persist = (raw: MaybePromise<string | null>, broadcast: boolean): MaybePromise<void> =>
    andThen(raw, (text) => {
      if (text === lastWritten) return
      return andThen(text === null ? storage!.removeItem(key!) : storage!.setItem(key!, text), () => {
        lastWritten = text
        if (broadcast) {
          if (channel) channel.postMessage(text)
          else if (isClient && syncMode() === 'broadcast' && typeof BroadcastChannel !== 'undefined') {
            // nobody listens in this tab (a by-key write to a freed key):
            // the other tabs still hear it, through a channel of the moment
            const once = new BroadcastChannel(channelName(key!, session))
            once.postMessage(text)
            once.close()
          }
          tellPeers({ raw: text })
        }
      })
    })

  /**
   * Write the current value. One write in flight at a time: a write asked
   * for while one is on its way runs after it, with the value current then,
   * so the last value always lands last.
   */
  const writeNow = (broadcast = true, remove = false): void => {
    if (!storage || key === undefined) return
    // the latest request wins: a set after a clear writes, a clear after a set removes
    if (inFlight) return void (queued = [broadcast || (queued?.[0] ?? false), remove])
    try {
      const done = persist(remove || value === undefined ? null : encode(value), broadcast)
      if (!isPromise(done)) return
      if (
        typeof process !== 'undefined' &&
        process.env.NODE_ENV !== 'production' &&
        store.options.writeDebounce !== undefined &&
        !debounceWarned
      ) {
        debounceWarned = true
        console.warn(
          `[smart-state] "${key}": writeDebounce on async storage - a write pending at pagehide may not land`
        )
      }
      inFlight = done
        .catch((error: unknown) => onError(error, 'write'))
        .finally(() => {
          inFlight = undefined
          const next = queued
          queued = undefined
          if (next) writeNow(...next)
        })
    } catch (error) {
      onError(error, 'write')
    }
  }

  /**
   * Whether storage already holds the current value, the envelope's expiry
   * aside (false when that cannot be told now: an async serializer).
   */
  const unchanged = (): boolean => {
    if (!storage || key === undefined || lastWritten === undefined) return false
    try {
      const { serializer = json as Serializer<T>, partialize } = store.options
      const written = serializer.write(partialize ? (partialize(value) as T) : value)
      if (isPromise(written)) return false
      // nothing stored: unchanged while the value is still the defaults
      if (lastWritten === null) return value === undefined || serializer.write(fresh()) === written
      let payload: string = lastWritten
      try {
        const parsed: unknown = JSON.parse(lastWritten)
        if (isEnvelope(parsed)) payload = parsed.value
      } catch {
        // a plain, non-JSON payload
      }
      return payload === written
    } catch {
      return false
    }
  }

  /** Resolves once no write is in flight or queued. */
  const drained = async (): Promise<void> => {
    while (inFlight) await inFlight
  }

  /** Debounced write: when it is due, and when its timer fires. */
  let due = 0
  let fireAt = 0

  const schedule = (at: number): void => {
    due = at
    // A pending timer firing earlier stays and re-arms itself for the rest:
    // a keystroke doesn't cost a clearTimeout + setTimeout.
    if (timer !== undefined && fireAt <= at) return
    clearTimeout(timer)
    fireAt = at
    timer = setTimeout(() => {
      timer = undefined
      if (Date.now() < due) schedule(due)
      else writeNow()
    }, at - Date.now())
  }

  const assign = (next: T, debounced?: boolean): void => {
    epoch++
    if (!debounced) {
      clearTimeout(timer)
      timer = undefined
    }
    value = next
    const ttl = store.options.ttl
    track(ttl === undefined ? undefined : Date.now() + ttl)
  }

  const store: Store<T> = {
    initial,
    key,
    options,
    signature,
    id,
    listeners: new Set(),
    get: () => {
      if (store.forward) return store.forward.get()
      if (!started) {
        started = true
        readStorage('read')
      }
      if (expiresAt !== undefined && Date.now() > expiresAt) expire()
      return value
    },
    touch: (onlyIfChanged) => {
      if (store.forward) return store.forward.touch(onlyIfChanged)
      if (onlyIfChanged && timer === undefined && unchanged()) return
      const debounce = store.options.writeDebounce
      assign(value, debounce !== undefined)
      if (debounce === undefined) writeNow()
      else schedule(Date.now() + debounce)
      notify()
    },
    set: (next) => {
      if (store.forward) return store.forward.set(next)
      const resolved = resolveNext(next, store.get())
      // before the stored value has arrived, the same value is still a choice
      // the user made: it must win over what storage holds
      if (Object.is(resolved, value) && (ready || !started)) return
      const debounce = store.options.writeDebounce
      assign(resolved, debounce !== undefined)
      if (debounce === undefined) writeNow()
      else schedule(Date.now() + debounce)
      notify()
    },
    controls: {
      reset: () => {
        if (store.forward) return store.forward.controls.reset()
        store.get()
        assign(fresh())
        writeNow()
        notify()
      },
      clear: () => {
        if (store.forward) return store.forward.controls.clear()
        store.get()
        assign(fresh())
        // through the queue: a write still on its way must not land after the removal
        writeNow(true, true)
        track(undefined)
        notify()
      },
      flush: () => store.flush(),
      hydrated: () => (store.forward ? store.forward.controls.hydrated() : ready),
      onHydrated: (listener) => {
        if (store.forward) return store.forward.controls.onHydrated(listener)
        hydratedListeners.add(listener)
        if (ready && persisted) queueMicrotask(() => hydratedListeners.has(listener) && listener())
        return () => hydratedListeners.delete(listener)
      },
      rehydrate: async () => {
        if (store.forward) return store.forward.controls.rehydrate()
        if (!storage || key === undefined) return
        started = true
        pending = undefined
        if (readStorage('read')) notify()
        if (pending) await pending
      }
    },
    subscribe: (listener) => {
      const target = adopt(store)
      target.listeners.add(listener)
      target.sync()
      return () => {
        target.listeners.delete(listener)
        // The last user of the store is gone: write what it typed now, then
        // free the store if nothing else uses it.
        if (target.listeners.size === 0) void target.flush()
        target.sync()
        release(target as Store<unknown>)
      }
    },
    sync: () => {
      if (store.listeners.size > 0 && !announced) {
        announced = true
        watched()?.forEach((listener) => listener())
      }
      const wanted =
        isClient &&
        store.listeners.size + (watched()?.size ?? 0) > 0 &&
        storage !== undefined &&
        key !== undefined &&
        syncMode() === 'broadcast' &&
        typeof BroadcastChannel !== 'undefined'
      if (wanted && !channel) {
        // sessionStorage gets its own channel: a localStorage store on the same
        // key must not hear it.
        channel = new BroadcastChannel(channelName(key as string, session))
        channel.onmessage = (event: MessageEvent) => {
          if (load(event.data as string | null, 'sync', session)) notify()
        }
        if (started && timer === undefined && !inFlight && !reading) {
          if (readStorage('sync')) notify()
        }
      } else if (!wanted && channel) {
        channel.close()
        channel = undefined
      }
    },
    flush: () => {
      if (store.forward) return store.forward.flush()
      if (timer !== undefined) {
        clearTimeout(timer)
        timer = undefined
        writeNow()
      }
      return drained()
    },
    dispose: () => {
      clearTimeout(timer)
      timer = undefined
      queued = undefined
      store.listeners.clear()
      channel?.close()
      channel = undefined
      store.pause()
    },
    pause: () => {
      disarm()
      if (samePeers && storage && key !== undefined) {
        samePeers.delete(self)
        forgetPeers(storage, key, samePeers)
        samePeers = undefined
      }
    },
    resume: () => {
      join()
      track(expiresAt)
      if (!started || !storage || timer !== undefined || inFlight || reading) return
      if (readStorage('sync')) notify()
    },
    onStorage: (event) => {
      const sync = syncMode()
      if (
        !sync ||
        (sync === 'broadcast' && typeof BroadcastChannel !== 'undefined') ||
        !storage ||
        event.storageArea !== (storage as unknown) ||
        (event.key !== null && event.key !== key)
      )
        return
      if (load(event.key === null ? null : event.newValue, 'sync')) notify()
    }
  }

  // A same-tab peer of another engine (a Vue useState on this key) wrote or
  // removed the value: take it like a value from another tab, without
  // mirroring or sending it on.
  const self: Peer = {
    receive: (message) => {
      if (message.unset) {
        epoch++
        clearTimeout(timer)
        timer = undefined
        lastWritten = null
        track(undefined)
        if (Object.is(value, undefined)) return
        value = undefined as T
        notify()
        return
      }
      if (load(message.raw, 'sync')) notify()
    },
    flush: () => void store.flush()
  }
  const join = (): void => {
    if (!isClient || !storage || key === undefined || samePeers) return
    samePeers = peersOf(storage, key)
    samePeers.add(self)
  }
  if (id !== undefined) join()
  return store
}

/** Flush every pending write when the page is hidden or closed. */
let listening = false

const listen = (): void => {
  if (listening) return
  listening = true
  const flush = (): void => stores.forEach((store) => store.flush())
  window.addEventListener('storage', (event) => stores.forEach((store) => store.onStorage(event)))
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}

const signatureOf = (o: StoreOptions<unknown>, initial: unknown): string | undefined => {
  try {
    return JSON.stringify([
      o.ttl,
      o.version,
      o.writeDebounce,
      o.syncTabs,
      [o.serializer, o.parse, o.schema, o.migrate, o.mergeDefaults, o.partialize].map((option) =>
        typeof option === 'function' || typeof option === 'object' ? 1 : option
      ),
      typeof initial === 'function' ? 0 : initial
    ])
  } catch {
    return undefined
  }
}

const storeId = (options: PersistOptions<unknown>): string =>
  `${options.storage ? 'custom' : (options.storageType ?? 'local')}:${options.storageKey}`

const register = (store: Store<unknown>): void => {
  listen()
  stores.set(store.id!, store)
  if (!primary.has(store.key!)) primary.set(store.key!, store)
}

/**
 * Free a keyed store nothing uses any more (no subscriber, no outside
 * listener, no pending write): ever-changing keys must not pile up. Its
 * options and initial value are remembered so the key can still be read and
 * written by key.
 */
const release = (store: Store<unknown> | undefined): void => {
  if (!store || stores.get(store.id!) !== store || store.listeners.size > 0) return
  const key = store.key!
  const isPrimary = primary.get(key) === store
  if (isPrimary && (watchers.get(key)?.size ?? 0) > 0) return
  store.flush()
  store.sync() // closes the channel
  store.pause()
  stores.delete(store.id!)
  if (!isPrimary) return
  primary.delete(key)
  remember(key, store.options as PersistOptions<unknown>, store.initial)
  for (const other of stores.values()) {
    if (other.key === key) {
      primary.set(key, other)
      break
    }
  }
}

/** A subscriber to a store that was freed in between (StrictMode, Activity): bring it back. */
const adopt = <T>(store: Store<T>): Store<T> => {
  while (store.forward) store = store.forward
  if (store.id === undefined) return store
  const live = stores.get(store.id) as Store<T> | undefined
  if (live && live !== store) return (store.forward = live)
  if (!live) {
    register(store as Store<unknown>)
    store.resume()
  }
  return store
}

/** The keyed store for by-key calls, recreated from remembered options if it was freed. */
const storeOf = (key: string): Store<unknown> | undefined => {
  const store = primary.get(key)
  if (store) return store
  const saved = remembered.get(key)
  return saved && keyedStore(saved.options, () => saved.initial)
}

/** Run `fn` on the keyed store, then free it again if nothing else uses it. */
const withStore = <R>(key: string, fn: (store: Store<unknown>) => R): R | undefined => {
  const store = storeOf(key)
  if (!store) return undefined
  try {
    return fn(store)
  } finally {
    release(store)
  }
}

/**
 * Add a listener to a key, whichever store holds it now or later (selectors,
 * `subscribeSmartState`); returns its remover. Read the value with
 * `peekSmartState`.
 */
export const watchSmartState = (key: string, listener: () => void): (() => void) => {
  watchersOf(key).add(listener)
  storeOf(key)?.sync()
  return () => {
    const set = watchers.get(key)
    set?.delete(listener)
    if (set?.size === 0) watchers.delete(key)
    const store = primary.get(key)
    store?.sync()
    release(store)
  }
}

/** The value of a key's live store, without reviving a freed one (undefined when there is none). */
export const peekSmartState = (key: string): unknown => primary.get(key)?.get()

/**
 * Forget every store of this tab, dropping pending writes and timers: a
 * fresh page, for test suites that clear storage between tests.
 */
export const resetStores = (): void => {
  stores.forEach((store) => store.dispose())
  stores.clear()
  primary.clear()
  watchers.clear()
  remembered.clear()
}

/** Whether a key's live store has hydrated (false when there is none, and on the server). */
export const isHydrated = (key: string): boolean => primary.get(key)?.controls.hydrated() ?? false

/**
 * The keyed store of `options`, created if needed. `peek`: a new one is not
 * registered (nor listening to the window) until something subscribes to it,
 * so a render that never commits leaves nothing behind.
 */
function keyedStore<T>(options: PersistOptions<T>, initialValue: T | (() => T), peek = false): Store<T> {
  const { storageKey: key, storage: custom, storageType } = options
  const id = storeId(options as PersistOptions<unknown>)
  let store = stores.get(id) as Store<T> | undefined
  const signature =
    typeof process !== 'undefined' && process.env.NODE_ENV !== 'production'
      ? signatureOf(options as StoreOptions<unknown>, initialValue)
      : undefined
  if (!store) {
    let storage: AsyncStorageLike | undefined
    try {
      storage = custom ?? (storageType === 'session' ? window.sessionStorage : window.localStorage) ?? undefined
    } catch (error) {
      ;(options.onError ?? console.warn)(error, 'read')
    }
    if (
      typeof process !== 'undefined' &&
      process.env.NODE_ENV !== 'production' &&
      custom &&
      options.syncTabs === 'storage'
    ) {
      console.warn(
        `[smart-state] "${key}": syncTabs 'storage' never fires for a custom storage - use 'broadcast' (or true)`
      )
    }
    store = createStore(resolveInitial(initialValue), options, storage, key, signature, id)
    if (!peek) register(store as Store<unknown>)
  } else {
    store.options = { ...store.options, ...options }
    if (
      typeof process !== 'undefined' &&
      process.env.NODE_ENV !== 'production' &&
      signature !== store.signature &&
      !store.warned
    ) {
      store.warned = true
      console.warn(
        `[smart-state] "${key}" is used with different options or initial values: ` +
          'they share one store, the first initial value wins, later options are merged in'
      )
    }
  }
  return store
}

/**
 * The shared store of a persisted key, for framework bindings: created on
 * first use, shared by every user of the storage and key. Undefined without
 * `persist` and on the server, where state is never shared between requests:
 * use `localStore` then. Pass the store a binding got last time as
 * `attached`: when it is still the live one, options changed since then are
 * merged in without the "different options" warning.
 */
export function smartStore<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T>,
  attached?: SmartStore<T>,
  peek = false
): SmartStore<T> | undefined {
  const persisted = persistOf(options)
  if (!persisted || !isClient) return undefined
  const id = storeId(persisted as PersistOptions<unknown>)
  const existing = stores.get(id) as Store<T> | undefined
  const mine = attached as Store<T> | undefined
  // the live store, or the not-yet-registered one this binding peeked last render
  if ((existing && existing === mine) || (!existing && peek && mine?.id === id && !mine.forward)) {
    // Options changed on a re-render (a new onError closure, a toggled
    // syncTabs or writeDebounce…) apply from now on.
    mine!.options = { ...mine!.options, ...persisted }
    return mine
  }
  return keyedStore(persisted, initialValue, peek)
}

/**
 * A store of one user only, in memory: no persistence, nothing shared.
 * `persisted`: it stands in for a persisted state where storage cannot be
 * read (the server), so it never reports itself hydrated.
 */
/**
 * A persisted store of one user only, not shared nor registered: a request's
 * own on the server, over a storage that reads that request (Nuxt's cookies).
 */
export function privateStore<T>(initialValue: T | (() => T), options: PersistOptions<T> & BindingOptions<T>): SmartStore<T> {
  return createStore(resolveInitial(initialValue), options, options.storage, options.storageKey, undefined, undefined, true)
}

export function localStore<T>(initialValue: T | (() => T), persisted = false): SmartStore<T> {
  return createStore(resolveInitial(initialValue), {}, undefined, undefined, undefined, undefined, persisted)
}

/** Free a keyed store if nothing uses it (no-op otherwise). */
export const releaseStore = (store: SmartStore<unknown>): void => release(store as Store<unknown>)

/**
 * Read a keyed smart state by key (undefined if nothing has used it yet, and
 * always on the server). Once nothing uses the key any more, the value is
 * read from storage with the key's last options.
 */
export function getSmartState<K extends RegistryKey>(storageKey: K): SmartStateRegistry[K] | undefined
export function getSmartState<T>(storageKey: string): T | undefined
export function getSmartState<T>(storageKey: string): T | undefined {
  return withStore(storageKey, (store) => store.get()) as T | undefined
}

/** Write a keyed smart state by key (no-op if nothing has used it yet, and always on the server). */
export function setSmartState<K extends RegistryKey>(
  storageKey: K,
  next: SmartStateRegistry[K] | ((current: SmartStateRegistry[K]) => SmartStateRegistry[K])
): void
export function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
export function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void {
  withStore(storageKey, (store) => (store as Store<T>).set(next))
}

/** `reset()` a keyed smart state by key (no-op if nothing has used it yet, and always on the server). */
export function resetSmartState(storageKey: RegistryKey | (string & {})): void {
  withStore(storageKey, (store) => store.controls.reset())
}

/**
 * `clear()` a keyed smart state by key: remove the persisted entry and go
 * back to the initial value (no-op if nothing has used it yet, and always on
 * the server).
 */
export function clearSmartState(storageKey: RegistryKey | (string & {})): void {
  withStore(storageKey, (store) => store.controls.clear())
}

/**
 * Listen to a keyed smart state by key. Works before anything uses the key.
 * Returns an unsubscribe function.
 */
export function subscribeSmartState<K extends RegistryKey>(
  storageKey: K,
  listener: (value: SmartStateRegistry[K]) => void
): () => void
export function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void
export function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void {
  let last: unknown
  const wrapped = (): void => {
    const value = primary.get(storageKey)?.get()
    if (Object.is(value, last)) return
    last = value
    listener(value as T)
  }
  const unwatch = watchSmartState(storageKey, wrapped)
  last = primary.get(storageKey)?.get()
  return unwatch
}

/** A smart state outside any framework: what `createSmartState` returns. */
export interface SmartState<T> extends SmartStateControls {
  /** The initial value (a lazy initializer has run). */
  readonly initial: T
  /** The current value. */
  get: () => T
  /** Set a value, or update it from the current one. */
  set: SetSmartState<T>
  /**
   * Listen to changes; the listener gets the new value. Returns the
   * unsubscribe function. While anything listens, the state stays in memory
   * and in sync with other tabs.
   */
  subscribe: (listener: (value: T) => void) => () => void
  /**
   * Let go of the state: remove every listener added through this object,
   * flush a pending write, and free the key if nothing else uses it.
   */
  destroy: () => void
}

/**
 * The framework-free smart state: persistent, shared by key with every other
 * user in this tab (React, Solid, Svelte, Vue or vanilla), synced across
 * tabs, with TTL, versioned migrations, validation and debounced writes.
 *
 * It stays alive until `destroy()`: debounced writes, the TTL timer and tab
 * sync work with or without subscribers. `destroy()` lets go of it (a
 * pending write is flushed, and if nothing else uses the key it is freed);
 * it can still be read and set afterwards, straight from storage. On the
 * server it is a plain in-memory value that starts from `initialValue`.
 */
export function createSmartState<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T> = {}
): SmartState<T> {
  return handle(initialValue, options, true)
}

/**
 * `createSmartState` for framework bindings: the same object, but alive only
 * while something subscribes, so a key nobody reads any more is freed (a
 * Svelte `.current` no template reads, a Solid owner disposed). Without a
 * subscriber, each write goes straight to storage.
 */
export function bindSmartState<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T> = {}
): SmartState<T> {
  return handle(initialValue, options, false)
}

const UNSET: unique symbol = Symbol('unset')

function handle<T>(initialValue: T | (() => T), options: SmartStateOptions<T>, hold: boolean): SmartState<T> {
  let store = (smartStore(initialValue, options) ?? localStore(initialValue, options.persist === true)) as Store<T>
  const removers = new Set<() => void>()
  /** Run `fn` on the live store, freeing it again when nothing listens. */
  const using = <R>(fn: (store: Store<T>) => R): R => {
    store = adopt(store)
    try {
      return fn(store)
    } finally {
      release(store as Store<unknown>)
    }
  }
  const subscribe = (listener: (value: T) => void): (() => void) => {
    let last: T | typeof UNSET = UNSET
    // subscribed first, read after: reading first freed the store in between,
    // and subscribing brought it back with a second read of storage
    const unsubscribe = store.subscribe(() => {
      const value = store.get()
      if (last === UNSET || Object.is(value, last)) return
      last = value
      listener(value)
    })
    // adopt() inside subscribe may have moved on to the live store
    while (store.forward) store = store.forward
    last = store.get()
    let active = true
    const remove = (): void => {
      if (!active) return
      active = false
      removers.delete(remove)
      unsubscribe()
    }
    removers.add(remove)
    return remove
  }
  // held: one listener of its own keeps the store (its timers, its channel) alive until destroy()
  if (hold) subscribe(() => {})
  else release(store as Store<unknown>)
  return {
    initial: store.initial,
    get: () => using((live) => live.get()),
    set: (next) => using((live) => live.set(next)),
    reset: () => using((live) => live.controls.reset()),
    clear: () => using((live) => live.controls.clear()),
    flush: () => using((live) => live.flush()),
    hydrated: () => using((live) => live.controls.hydrated()),
    onHydrated: (listener) => {
      // listening to hydration holds the store until the listener is removed
      const hold = subscribe(() => {})
      const remove = store.controls.onHydrated(listener)
      return () => {
        remove()
        hold()
      }
    },
    rehydrate: () => using((live) => live.controls.rehydrate()),
    subscribe,
    destroy: () => removers.forEach((remove) => remove())
  }
}
