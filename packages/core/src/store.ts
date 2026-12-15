// The framework-free engine of smart-state: one store per storage and key in
// this tab, shared by every user of the key, freed when the last one leaves.
// React, Solid, Svelte and the vanilla API are thin bindings over it.
import {
  decodeStored,
  encodeEnvelope,
  json,
  type DecodeOptions,
  type Serializer,
  type StorageLike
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
  /** Custom synchronous storage backend; takes precedence over `storageType`. */
  storage?: StorageLike
  /**
   * Keep the value in sync across browser tabs. `true`/`'storage'` use the
   * `storage` event (localStorage only); `'broadcast'` uses a BroadcastChannel
   * (`vss:<key>`, `vss:session:<key>` for sessionStorage), which also covers
   * sessionStorage and custom storage, and falls back to the
   * `storage` event where BroadcastChannel is unavailable.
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
  /** Write a pending debounced value to storage right now (no-op without one). */
  flush: () => void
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
}

type StoreOptions<T> = Omit<Partial<PersistOptions<T>>, 'persist'>

interface Store<T> extends SmartStore<T> {
  readonly key: string | undefined
  options: StoreOptions<T>
  readonly listeners: Set<() => void>
  readonly sync: () => void
  readonly flush: () => void
  readonly onStorage: (event: StorageEvent) => void
  readonly signature: string | undefined
  /** `storeId`, keyed stores only. */
  readonly id: string | undefined
  /** Stop timers of a store no longer registered (see `release`). */
  readonly pause: () => void
  /** Re-arm a paused store and catch up with storage. */
  readonly resume: () => void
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
  storage?: StorageLike,
  key?: string,
  signature?: string,
  id?: string
): Store<T> {
  const session = id !== undefined && id.startsWith('session:')
  let value = initial
  let hydrated = !storage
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

  const onError = (error: unknown, context: ErrorContext): void =>
    store.options.onError
      ? store.options.onError(error, context)
      : console.warn(`[smart-state] ${context} failed${key ? ` for key "${key}"` : ''}`, error)

  const watched = (): Set<() => void> | undefined =>
    key !== undefined && primary.get(key) === store ? watchers.get(key) : undefined

  const notify = (): void => {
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
    value = initial
  }

  const track = (expires: number | undefined): void => {
    expiresAt = expires
    // A pending timer firing before the new expiry stays: it re-arms itself,
    // so a write per keystroke doesn't cost a clearTimeout + setTimeout.
    if (expires !== undefined && armed !== undefined && armed <= expires + 1) return
    disarm()
    if (expires === undefined) return
    // setTimeout fires at once past ~24.8 days: wait in steps and re-arm.
    const delay = Math.min(Math.max(expires - Date.now(), 0) + 1, 2 ** 31 - 1)
    armed = Date.now() + delay
    expiryTimer = setTimeout(() => {
      armed = undefined
      if (expiresAt === undefined) return
      if (Date.now() <= expiresAt) return track(expiresAt)
      expire()
      notify()
    }, delay)
  }

  /**
   * Apply a raw value read from storage or another tab; returns whether the
   * value changed. `mirror`: also store it here (sessionStorage is per tab).
   */
  const load = (raw: string | null, context: 'read' | 'sync', mirror?: boolean): boolean => {
    if (raw !== null && raw === lastWritten) return false
    let next = initial
    let expires: number | undefined
    let migrated = false
    if (raw !== null) {
      try {
        const decoded = decodeStored(raw, store.options, key ?? '')
        if (decoded.rejected) throw decoded.rejected
        if (decoded.unsupported) {
          console.error('[smart-state]', decoded.unsupported.message)
        }
        if (decoded.expired && storage && key !== undefined) {
          storage.removeItem(key)
          raw = null
        } else if (!decoded.discarded && !decoded.unsupported) {
          next = decoded.value as T
          expires = decoded.expires
          migrated = decoded.migrated === true
          const merge = store.options.mergeDefaults
          if (merge !== undefined && merge !== false && isPlainObject(next) && isPlainObject(initial)) {
            next = merge === true ? { ...initial, ...next } : merge(next, initial)
          }
        }
      } catch (error) {
        onError(error, context)
        return false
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
    if (migrated && context === 'read') writeNow(false)
    return changed
  }

  const encode = (current: T): string => {
    const { serializer = json as Serializer<T>, ttl, version } = store.options
    return encodeEnvelope(
      serializer.write(current),
      ttl === undefined ? undefined : (expiresAt ?? Date.now() + ttl),
      version
    )
  }

  const writeNow = (broadcast = true): void => {
    if (!storage || key === undefined) return
    try {
      const raw = value === undefined ? null : encode(value)
      if (raw === lastWritten) return
      if (raw === null) storage.removeItem(key)
      else storage.setItem(key, raw)
      lastWritten = raw
      if (broadcast) {
        channel?.postMessage(raw)
        tellPeers({ raw })
      }
    } catch (error) {
      onError(error, 'write')
    }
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
      if (!hydrated) {
        hydrated = true
        try {
          load(storage!.getItem(key!), 'read')
        } catch (error) {
          onError(error, 'read')
        }
      }
      if (expiresAt !== undefined && Date.now() > expiresAt) expire()
      return value
    },
    set: (next) => {
      if (store.forward) return store.forward.set(next)
      const resolved = resolveNext(next, store.get())
      if (Object.is(resolved, value)) return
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
        assign(initial)
        writeNow()
        notify()
      },
      clear: () => {
        if (store.forward) return store.forward.controls.clear()
        store.get()
        assign(initial)
        try {
          if (key !== undefined) storage?.removeItem(key)
          channel?.postMessage(null)
          tellPeers({ raw: null })
        } catch (error) {
          onError(error, 'write')
        }
        lastWritten = null
        track(undefined)
        notify()
      },
      flush: () => store.flush()
    },
    subscribe: (listener) => {
      const target = adopt(store)
      target.listeners.add(listener)
      target.sync()
      return () => {
        target.listeners.delete(listener)
        // The last user of the store is gone: write what it typed now, then
        // free the store if nothing else uses it.
        if (target.listeners.size === 0) target.flush()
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
        store.listeners.size + (watched()?.size ?? 0) > 0 &&
        storage !== undefined &&
        key !== undefined &&
        store.options.syncTabs === 'broadcast' &&
        typeof BroadcastChannel !== 'undefined'
      if (wanted && !channel) {
        // sessionStorage gets its own channel: a localStorage store on the same
        // key must not hear it.
        channel = new BroadcastChannel(channelName(key as string, session))
        channel.onmessage = (event: MessageEvent) => {
          if (load(event.data as string | null, 'sync', session)) notify()
        }
        if (hydrated && timer === undefined) {
          try {
            if (load(storage.getItem(key as string), 'sync')) notify()
          } catch (error) {
            onError(error, 'sync')
          }
        }
      } else if (!wanted && channel) {
        channel.close()
        channel = undefined
      }
    },
    flush: () => {
      if (store.forward) return store.forward.flush()
      if (timer === undefined) return
      clearTimeout(timer)
      timer = undefined
      writeNow()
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
      if (!hydrated || !storage || timer !== undefined) return
      try {
        if (load(storage.getItem(key!), 'sync')) notify()
      } catch (error) {
        onError(error, 'sync')
      }
    },
    onStorage: (event) => {
      const sync = store.options.syncTabs
      if (
        !sync ||
        (sync === 'broadcast' && typeof BroadcastChannel !== 'undefined') ||
        !storage ||
        event.storageArea !== storage ||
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
    flush: () => store.flush()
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
      [o.serializer, o.parse, o.schema, o.migrate, o.mergeDefaults].map((option) =>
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

function keyedStore<T>(options: PersistOptions<T>, initialValue: T | (() => T)): Store<T> {
  const { storageKey: key, storage: custom, storageType } = options
  const id = storeId(options as PersistOptions<unknown>)
  let store = stores.get(id) as Store<T> | undefined
  const signature =
    typeof process !== 'undefined' && process.env.NODE_ENV !== 'production'
      ? signatureOf(options as StoreOptions<unknown>, initialValue)
      : undefined
  if (!store) {
    let storage: StorageLike | undefined
    try {
      storage = custom ?? (storageType === 'session' ? window.sessionStorage : window.localStorage) ?? undefined
    } catch (error) {
      ;(options.onError ?? console.warn)(error, 'read')
    }
    store = createStore(resolveInitial(initialValue), options, storage, key, signature, id)
    register(store as Store<unknown>)
    listen()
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
  attached?: SmartStore<T>
): SmartStore<T> | undefined {
  const persisted = persistOf(options)
  if (!persisted || !isClient) return undefined
  const existing = stores.get(storeId(persisted as PersistOptions<unknown>)) as Store<T> | undefined
  if (existing && existing === attached) {
    // Options changed on a re-render (a new onError closure, a toggled
    // syncTabs or writeDebounce…) apply from now on.
    existing.options = { ...existing.options, ...persisted }
    return existing
  }
  return keyedStore(persisted, initialValue)
}

/** A store of one user only, in memory: no persistence, nothing shared. */
export function localStore<T>(initialValue: T | (() => T)): SmartStore<T> {
  return createStore(resolveInitial(initialValue), {})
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

function handle<T>(initialValue: T | (() => T), options: SmartStateOptions<T>, hold: boolean): SmartState<T> {
  let store = (smartStore(initialValue, options) ?? localStore(initialValue)) as Store<T>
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
    let last = using((live) => live.get())
    const unsubscribe = store.subscribe(() => {
      const value = store.get()
      if (Object.is(value, last)) return
      last = value
      listener(value)
    })
    // adopt() inside subscribe may have moved on to the live store
    while (store.forward) store = store.forward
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
    subscribe,
    destroy: () => removers.forEach((remove) => remove())
  }
}
