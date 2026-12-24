// The stores of this page: one per storage and key, shared by every user of
// the key, freed when the last one leaves; and the by-key API over them.
// What a store does is an engine's (engine.ts, lite-engine.ts).
import type { AsyncStorageLike } from './envelope'
import { onClient, registry, type SmartStateConfig } from './registry'
import type {
  BindingOptions,
  ErrorContext,
  PersistOptions,
  RegistryKey,
  SetSmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  SmartStore,
  StorageRef,
  StorageType,
  Store,
  StoreOptions
} from './types'

const { stores, primary, watchers, remembered, peeked, changes } = registry

/** How many freed keys are remembered: ever-changing ones must not pile up. */
const REMEMBERED_KEYS = 256

/** Listen to every change of every keyed state in this tab; returns the remover. */
export const onAnyChange = (listener: (key: string, value: unknown) => void): (() => void) => {
  changes.add(listener)
  return () => changes.delete(listener)
}

export const resolveNext = <T>(next: T | ((current: T) => T), current: T): T =>
  typeof next === 'function' ? (next as (current: T) => T)(current) : next

/** The initial value, calling a lazy initializer. */
export const resolveInitial = <T>(initial: T | (() => T)): T =>
  typeof initial === 'function' ? (initial as () => T)() : initial

export const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const proto: unknown = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** The persistence options, when persistence is on. */
export const persistOf = <T>(options: SmartStateOptions<T>): PersistOptions<T> | undefined =>
  options.persist === true ? options : undefined

/** The key as storage sees it, with the configured prefix. */
export const storedKey = (key: string): string => (registry.config.prefix ?? '') + key

/** Tell whoever wants to know that something failed. */
export const report = (options: { onError?: PersistOptions<unknown>['onError'] }, key: string | undefined, error: unknown, context: ErrorContext): void => {
  const { onError } = registry.config
  try {
    if (options.onError) options.onError(error, context)
    else if (onError) onError(error, context, key ?? '')
    else console.warn(`[smart-state] ${context} failed${key ? ` for key "${key}"` : ''}`, error)
  } catch (thrown) {
    // a handler that throws must not break the write queue
    console.error(thrown)
  }
}

/** Run over the listeners of a store's key, by id and, for the first store of a key, by bare key. */
export const eachWatcher = ({ key, id }: Store<unknown>, run: (listener: () => void) => void): void => {
  if (key === undefined || !stores.has(id!)) return
  watchers.get(id!)?.forEach(run)
  if (primary.get(key) === id) watchers.get(key)?.forEach(run)
}

/**
 * A replaced store sends what it is asked on to the one that replaced it: a
 * setter kept in a closure goes on working.
 */
export const routed = <T>(store: Store<T>): Store<T> => {
  type Fns = Record<string, (...args: unknown[]) => unknown>
  const route = (own: Fns, there: (to: Store<T>) => unknown): void => {
    for (const name of Object.keys(own)) {
      const run = own[name]!
      own[name] = (...args) => (store.forward ? (there(store.forward) as Fns)[name]! : run)(...args)
    }
  }
  const { get, set, touch, flush } = store
  const main = { get, set, touch, flush }
  route(main as unknown as Fns, (to) => to)
  route(store.controls as unknown as Fns, (to) => to.controls)
  return Object.assign(store, main)
}

/** Add a user to a store, brought back or replaced by the live one of its key. */
export const subscribeTo = <T>(store: Store<T>, listener: () => void): (() => void) => {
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
}

/** Flush every pending write when the page is hidden or closed. */
const listen = (): void => {
  // React Native has a window without events: nothing to listen to there
  if (registry.listening || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
  registry.listening = true
  const flush = (): void => stores.forEach((store) => void store.flush())
  window.addEventListener('storage', ({ key, newValue, storageArea }) => {
    if (!storageArea) return
    const area = `${storageId(storageArea)}:`
    if (key !== null) stores.get(area + key)?.onStorage(newValue)
    // the other tab called storage.clear()
    else stores.forEach((store) => store.id!.startsWith(area) && store.onStorage(null))
  })
  window.addEventListener('pagehide', flush)
  if (typeof document === 'undefined') return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}

const webStorage = (type?: StorageType): Storage | undefined =>
  type === 'session' ? window.sessionStorage : window.localStorage

/** `local`, `session`, `~<name>` or `#<n>`: one id per storage. */
const storageId = (storage: AsyncStorageLike): string => {
  for (const type of ['local', 'session'] as const) {
    try {
      if (storage === (webStorage(type) as unknown)) return type
    } catch {
      // blocked: not this one
    }
  }
  if (typeof storage.name === 'string') return `~${storage.name}`
  let id = registry.storageIds.get(storage)
  if (!id) registry.storageIds.set(storage, (id = `#${++registry.storageCount}`))
  return id
}

const storeId = (key: string, { storage, storageType = 'local' }: StorageRef): string =>
  `${storage ? storageId(storage) : storageType}:${storedKey(key)}`

const signatureOf = (o: StoreOptions<unknown>, initial: unknown): string | undefined => {
  try {
    return JSON.stringify([
      o.ttl,
      o.version,
      o.writeDebounce,
      o.writeThrottle,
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

/** Clears `peeked` once the render that filled it is over. */
let peekTimer: ReturnType<typeof setTimeout> | undefined

const register = (store: Store<unknown>): void => {
  listen()
  stores.set(store.id!, store)
  if (peeked.delete(store.id!) && peeked.size === 0) clearTimeout(peekTimer)
  if (!stores.has(primary.get(store.key!) ?? '')) primary.set(store.key!, store.id!)
}

const remember = (id: string, key: string, options: PersistOptions<unknown>, initial: unknown): void => {
  remembered.delete(id)
  remembered.set(id, { options, initial })
  if (!primary.has(key)) primary.set(key, id)
  if (remembered.size <= REMEMBERED_KEYS) return
  // the least recently freed goes, as if never used: by-key calls no-op again
  const [oldest, { options: { storageKey } }] = remembered.entries().next().value!
  remembered.delete(oldest)
  if (primary.get(storageKey) === oldest && !stores.has(oldest)) primary.delete(storageKey)
}

/**
 * Free a keyed store nothing uses any more (no subscriber, no outside
 * listener, no read or write on its way): ever-changing keys must not pile
 * up. Its options and initial value are remembered so the key can still be
 * read and written by key.
 */
export function release(store: Store<unknown> | undefined): void {
  if (!store || stores.get(store.id!) !== store || store.listeners.size > 0) return
  const { id, key } = store as { id: string; key: string }
  const isPrimary = primary.get(key) === id
  if ((watchers.get(id)?.size ?? 0) > 0 || (isPrimary && (watchers.get(key)?.size ?? 0) > 0)) return
  void store.flush()
  // comes back here once the read or the write has landed
  if (store.busy()) return
  store.sync() // closes the channel
  store.sleep()
  stores.delete(id)
  remember(id, key, store.options as PersistOptions<unknown>, store.initial)
  if (!isPrimary) return
  for (const other of stores.values()) {
    if (other.key === key) {
      primary.set(key, other.id!)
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
    store.wake()
  }
  return store
}

/** The keyed store for by-key calls, recreated from remembered options if it was freed. */
const storeOf = (key: string, from?: StorageRef): Store<unknown> | undefined => {
  const id = from ? storeId(key, from) : primary.get(key)
  if (id === undefined) return undefined
  const saved = remembered.get(id)
  return stores.get(id) ?? (saved && onClient() ? keyedStore(saved.options, () => saved.initial) : undefined)
}

/** Run `fn` on the keyed store, then free it again if nothing else uses it. */
const withStore = <R>(key: string, from: StorageRef | undefined, fn: (store: Store<unknown>) => R): R | undefined => {
  const store = storeOf(key, from)
  if (!store) return undefined
  try {
    return fn(store)
  } finally {
    release(store)
  }
}

const liveStore = (key: string, from?: StorageRef): Store<unknown> | undefined => {
  const id = from ? storeId(key, from) : primary.get(key)
  const live = id === undefined ? undefined : stores.get(id)
  if (live || peeked.size === 0) return live
  if (from) return peeked.get(id!)
  for (const store of peeked.values()) if (store.key === key) return store
  return undefined
}

/**
 * Add a listener to a key, whichever store holds it now or later (selectors,
 * `subscribeSmartState`); returns its remover. Read the value with
 * `peekSmartState`. Does nothing on the server, where no store is shared.
 */
export const watchSmartState = (key: string, listener: () => void, from?: StorageRef): (() => void) => {
  if (!onClient()) return () => undefined
  const slot = from ? storeId(key, from) : key
  const set = watchers.get(slot) ?? new Set()
  watchers.set(slot, set.add(listener))
  storeOf(key, from)?.sync()
  return () => {
    set.delete(listener)
    if (set.size === 0 && watchers.get(slot) === set) watchers.delete(slot)
    const store = liveStore(key, from)
    store?.sync()
    release(store)
  }
}

/** The value of a key's live store, without reviving a freed one (undefined when there is none). */
export const peekSmartState = (key: string, from?: StorageRef): unknown => liveStore(key, from)?.get()

/** Whether a key's live store has hydrated (false when there is none, and on the server). */
export const isHydrated = (key: string, from?: StorageRef): boolean =>
  liveStore(key, from)?.controls.hydrated() ?? false

/**
 * Forget every store of this tab, dropping pending writes and timers: a
 * fresh page, for test suites that clear storage between tests.
 */
export const resetStores = (): void => {
  stores.forEach((store) => store.dispose())
  for (const map of [stores, primary, watchers, remembered, peeked]) map.clear()
  registry.held = false
  registry.config = {}
}

/**
 * The keyed store of `options`, created if needed. `peek`: a new one is not
 * registered (nor listening to the window) until something subscribes to it,
 * so a render that never commits leaves nothing behind.
 */
function keyedStore<T>(options: PersistOptions<T>, initialValue: T | (() => T), peek = false): Store<T> {
  const { storageKey: key, storage: custom, storageType } = options
  const id = storeId(key, options)
  let store = (stores.get(id) ?? peeked.get(id)) as Store<T> | undefined
  const signature = typeof process !== 'undefined' && process.env.NODE_ENV !== 'production' ? signatureOf(options as StoreOptions<unknown>, initialValue) : undefined
  if (!store) {
    let storage: AsyncStorageLike | undefined
    try {
      storage = custom ?? webStorage(storageType) ?? undefined
    } catch (error) {
      report(options, key, error, 'read')
    }
    // written inline, not in a variable: bundlers then drop it from production
    if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
      if (custom && options.syncTabs === 'storage' && id.startsWith('~') !== id.startsWith('#')) {
        console.warn(
          `[smart-state] "${key}": syncTabs 'storage' never fires for a custom storage - use 'broadcast' (or true)`
        )
      }
      if (id.startsWith('#') && [...stores.keys()].some((other) => other.startsWith('#') && other.endsWith(`:${storedKey(key)}`))) {
        console.warn(
          `[smart-state] "${key}" is used with two storage objects: two separate states. Create the storage once, or give it a name`
        )
      }
    }
    store = registry.create!(resolveInitial(initialValue), options, storage, key, signature, id, true)
    if (peek) {
      // the other components of this render meet the same store; what never
      // commits is forgotten
      if (peeked.size === 0) peekTimer = setTimeout(() => peeked.clear())
      peeked.set(id, store as Store<unknown>)
    } else register(store as Store<unknown>)
  } else {
    store.options = { ...store.options, ...options }
    if (!peek && !stores.has(id)) register(store as Store<unknown>)
    if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production' && signature !== store.signature && !store.warned) {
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
 * merged in without the "different options" warning, and a storage object
 * created again by every render does not make a new state.
 */
export function smartStore<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T>,
  attached?: SmartStore<T>,
  peek = false
): SmartStore<T> | undefined {
  const persisted = persistOf(options)
  if (!persisted || !onClient()) return undefined
  const mine = attached as Store<T> | undefined
  const id = storeId(persisted.storageKey, persisted)
  const same = mine?.id === id || (mine?.key === persisted.storageKey && mine.id!.startsWith('#') && id.startsWith('#'))
  if (same) {
    const existing = stores.get(mine!.id!) as Store<T> | undefined
    // the live store, or the not-yet-registered one this binding peeked last render
    if (existing ? existing === mine : peek && !mine!.forward) {
      // Options changed on a re-render (a new onError closure, a toggled
      // syncTabs or writeDebounce…) apply from now on.
      if (mine!.options !== persisted) mine!.options = { ...mine!.options, ...persisted }
      return mine
    }
  }
  return keyedStore(persisted, initialValue, peek)
}

/**
 * A persisted store of one user only, not shared nor registered: a request's
 * own on the server, over a storage that reads that request (Nuxt's cookies).
 */
export function privateStore<T>(initialValue: T | (() => T), options: PersistOptions<T> & BindingOptions<T>): SmartStore<T> {
  return registry.create!(resolveInitial(initialValue), options, options.storage, options.storageKey, undefined, undefined, true)
}

/**
 * A store of one user only, in memory: no persistence, nothing shared.
 * `persisted`: it stands in for a persisted state where storage cannot be
 * read (the server), so it never reports itself hydrated.
 */
export function localStore<T>(initialValue: T | (() => T), persisted = false, options: BindingOptions<T> = {}): SmartStore<T> {
  return registry.create!(resolveInitial(initialValue), options as StoreOptions<T>, undefined, undefined, undefined, undefined, persisted)
}

/**
 * Settings of every persisted state in this page: a key prefix, a shared
 * `onError`, `client: true` for a Web Worker. Call it once, before the first
 * state is made.
 */
export const configureSmartState = (config: SmartStateConfig): void => void Object.assign(registry.config, config)

/**
 * Let by-key calls use a key before any state does: `setSmartState` in a
 * router guard, `getSmartState` in an API client.
 */
export function declareSmartState<T>(initialValue: T | (() => T), options: PersistOptions<T>): void {
  if (!onClient()) return
  const id = storeId(options.storageKey, options)
  if (!stores.has(id)) remember(id, options.storageKey, options as PersistOptions<unknown>, resolveInitial(initialValue))
}

/**
 * Read a keyed smart state by key (undefined if nothing has used it yet, and
 * always on the server). Once nothing uses the key any more, the value is
 * read from storage with the key's last options. With an async storage that
 * read takes a moment: `loadSmartState` waits for it. `from` tells a key used
 * in two storages apart.
 */
export function getSmartState<K extends RegistryKey>(storageKey: K, from?: StorageRef): SmartStateRegistry[K] | undefined
export function getSmartState<T>(storageKey: string, from?: StorageRef): T | undefined
export function getSmartState<T>(storageKey: string, from?: StorageRef): T | undefined {
  return withStore(storageKey, from, (store) => store.get()) as T | undefined
}

/** `getSmartState`, once the stored value has been read. */
export function loadSmartState<K extends RegistryKey>(storageKey: K, from?: StorageRef): Promise<SmartStateRegistry[K] | undefined>
export function loadSmartState<T>(storageKey: string, from?: StorageRef): Promise<T | undefined>
export async function loadSmartState<T>(storageKey: string, from?: StorageRef): Promise<T | undefined> {
  const store = storeOf(storageKey, from)
  if (!store) return undefined
  const leave = store.subscribe(() => undefined)
  try {
    await store.controls.whenHydrated()
    return store.get() as T
  } finally {
    leave()
  }
}

/** Write a keyed smart state by key (no-op if nothing has used it yet, and always on the server). */
export function setSmartState<K extends RegistryKey>(
  storageKey: K,
  next: SmartStateRegistry[K] | ((current: SmartStateRegistry[K]) => SmartStateRegistry[K]),
  from?: StorageRef
): void
export function setSmartState<T>(storageKey: string, next: T | ((current: T) => T), from?: StorageRef): void
export function setSmartState<T>(storageKey: string, next: T | ((current: T) => T), from?: StorageRef): void {
  withStore(storageKey, from, (store) => (store as Store<T>).set(next))
}

/** `reset()` a keyed smart state by key (no-op if nothing has used it yet, and always on the server). */
export function resetSmartState(storageKey: RegistryKey | (string & {}), from?: StorageRef): void {
  withStore(storageKey, from, (store) => store.controls.reset())
}

/**
 * `clear()` a keyed smart state by key: remove the persisted entry and go
 * back to the initial value (no-op if nothing has used it yet, and always on
 * the server).
 */
export function clearSmartState(storageKey: RegistryKey | (string & {}), from?: StorageRef): void {
  withStore(storageKey, from, (store) => store.controls.clear())
}

/** Every key a state has used in this page and not yet forgotten. */
export const smartStateKeys = (): string[] => [...primary.keys()]

/**
 * `clear()` every persisted state of the page (a logout), or those whose key
 * `match` accepts. With a configured `prefix` the entries of localStorage and
 * sessionStorage under it go too, used in this page or not.
 */
export function clearSmartStates(match: (storageKey: string) => boolean = () => true): void {
  for (const id of new Set([...stores.keys(), ...remembered.keys()])) {
    const { storageKey, storage, storageType } = (stores.get(id)?.options ?? remembered.get(id)?.options) as PersistOptions<unknown>
    if (match(storageKey)) clearSmartState(storageKey, { storage, storageType } as StorageRef)
  }
  const { prefix } = registry.config
  if (!prefix || !onClient()) return
  for (const type of ['local', 'session'] as const) {
    try {
      const area = webStorage(type)
      if (!area) continue
      for (const key of Object.keys(area)) if (key.startsWith(prefix) && match(key.slice(prefix.length))) area.removeItem(key)
    } catch {
      // blocked: nothing of ours in there
    }
  }
}

/**
 * Hold every write to storage, for the whole page: until the user consents.
 * States go on in memory.
 */
export const pauseSmartStates = (): void => {
  // one process, every visitor: a pause there would be everybody's
  if (!onClient()) return
  stores.forEach((store) => void store.flush())
  registry.held = true
}

/** End `pauseSmartStates`: what changed meanwhile is written now. */
export const resumeSmartStates = (): void => {
  registry.held = false
  stores.forEach((store) => {
    store.release()
    release(store)
  })
}

/**
 * Listen to a keyed smart state by key. Works before anything uses the key.
 * Returns an unsubscribe function.
 */
export function subscribeSmartState<K extends RegistryKey>(
  storageKey: K,
  listener: (value: SmartStateRegistry[K]) => void,
  from?: StorageRef
): () => void
export function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void, from?: StorageRef): () => void
export function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void, from?: StorageRef): () => void {
  let last: unknown
  const unwatch = watchSmartState(
    storageKey,
    () => {
      const value = peekSmartState(storageKey, from)
      if (Object.is(value, last)) return
      last = value
      listener(value as T)
    },
    from
  )
  last = peekSmartState(storageKey, from)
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
   * Listen to a slice: `listener` runs only when what `selector` picks
   * changes (per `isEqual`, `Object.is` by default).
   */
  select: <S>(selector: (value: T) => S, listener: (slice: S) => void, isEqual?: (a: S, b: S) => boolean) => () => void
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
  const held = <R>(run: (controls: SmartStateControls) => Promise<R>): Promise<R> => {
    const leave = subscribe(() => {})
    return run(store.controls).finally(leave)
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
    whenHydrated: () => held((controls) => controls.whenHydrated()),
    rehydrate: () => held((controls) => controls.rehydrate()),
    persistent: () => using((live) => live.controls.persistent()),
    pause: () => using((live) => live.controls.pause()),
    resume: () => using((live) => live.controls.resume()),
    subscribe,
    select: (selector, listener, isEqual = Object.is) => {
      let last = selector(using((live) => live.get()))
      return subscribe((value) => {
        const next = selector(value)
        if (isEqual(last, next)) return
        last = next
        listener(next)
      })
    },
    destroy: () => removers.forEach((remove) => remove())
  }
}
