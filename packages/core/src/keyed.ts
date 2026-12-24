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

const { stores, watchers, dormant, changes } = registry

/** `watch` also tells when only the status changed: hydrated, or a write that failed. */
export interface BoundSmartState<T> extends SmartState<T> {
  watch: (listener: () => void) => () => void
}

const UNSET: unique symbol = Symbol()

/** How many stores nothing uses are kept. */
const DORMANT_STORES = 256

/** Listen to every change of every keyed state in this tab; returns the remover. */
export const onAnyChange = (listener: (key: string, value: unknown) => void): (() => void) => {
  changes.add(listener)
  return () => changes.delete(listener)
}

export const resolveNext = <T>(next: T | ((current: T) => T), current: T): T =>
  typeof next === 'function' ? (next as (current: T) => T)(current) : next

/** The initial value, calling a lazy initializer. */
export const resolveInitial = <T>(initial: T | (() => T)): T => resolveNext(initial as T | ((current: T) => T), undefined as T)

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
export const report = (options: { onError?: PersistOptions<unknown>['onError'] }, key = '', error: unknown, context: ErrorContext): void => {
  const { onError } = registry.config
  try {
    if (options.onError) options.onError(error, context)
    else if (onError) onError(error, context, key)
    else console.warn(`[smart-state] ${context} failed for key "${key}"`, error)
  } catch (thrown) {
    // a handler that throws must not break the write queue
    console.error(thrown)
  }
}

/** Run over the listeners of a store's key, by id and, for the first store of a key, by bare key. */
export const eachWatcher = ({ key, id }: Store<unknown>, run: (listener: () => void) => void): void => {
  if (key === undefined || !stores.has(id!)) return
  watchers.get(id!)?.forEach(run)
  const byKey = watchers.get(key)
  if (byKey && storeOf(key)!.id === id) byKey.forEach(run)
}

/** The value of a store changed: tell its users, whoever watches the key, and the devtools. */
export const notifyOf = <T>(store: Store<T>): void => {
  const { key, listeners } = store
  listeners.forEach((listener) => listener())
  eachWatcher(store as Store<unknown>, (listener) => listener())
  if (key !== undefined) changes.forEach((listener) => listener(key, store.get()))
}

/** Add a user to a store: it is live from now until the last one leaves. */
export const subscribeTo = <T>(store: Store<T>, listener: () => void): (() => void) => {
  register(store as Store<unknown>)
  store.asleep = 0
  store.listeners.add(listener)
  store.sync()
  return () => {
    store.listeners.delete(listener)
    release(store as Store<unknown>)
  }
}

/** Flush every pending write when the page is hidden or closed. */
const listen = (): void => {
  // React Native has a window without events: nothing to listen to there
  if (registry.listening || !globalThis.window?.addEventListener) return
  registry.listening = true
  window.addEventListener('storage', ({ key, newValue, storageArea }) => {
    if (!storageArea) return
    const area = `${storageId(storageArea)}:`
    // without a key: the other tab called storage.clear()
    stores.forEach((store, id) => {
      if (key === null ? id.startsWith(area) : id === area + key) store.heard(newValue)
    })
  })
  // hidden or shown again: there is nothing left to write then
  for (const event of ['pagehide', 'visibilitychange']) {
    window.addEventListener(event, () => stores.forEach((store) => void store.flush()), true)
  }
}

const webStorage = (type?: StorageType): Storage | undefined => window[type === 'session' ? 'sessionStorage' : 'localStorage']

/** `local`, `session`, `~<name>` or `#<n>`: one id per storage. */
const storageId = (storage: AsyncStorageLike): string => {
  for (const type of ['local', 'session'] as const) {
    try {
      if (storage === webStorage(type)) return type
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

/** What two users of a key should agree on: the options, and the initial value unless it is a function. */
const signatureOf = (o: StoreOptions<unknown>, initial: unknown): Array<string | undefined> => {
  const text = (value: unknown): string | undefined => {
    try {
      return JSON.stringify(value)
    } catch {
      return undefined
    }
  }
  return [
    text([
      o.ttl,
      o.version,
      String(o.writeDebounce),
      o.syncTabs,
      [o.serializer, o.parse, o.schema, o.migrate, o.mergeDefaults, o.partialize].map((option) =>
        typeof option === 'function' || typeof option === 'object' ? 1 : option
      )
    ]),
    typeof initial === 'function' ? undefined : text(initial)
  ]
}

export const register = (store: Store<unknown>): void => {
  const { id } = store
  if (store.live || id === undefined) return
  listen()
  dormant.delete(id)
  stores.set(id, store)
  store.live = true
  // freed since: what it held may not be what storage has (partialize, another tab)
  store.wake(store.asleep === 2)
  // whoever watched the key before there was a state sees it now
  eachWatcher(store, (listener) => listener())
}

/** Keep a store nothing uses for by-key calls and the next user of its key; the oldest goes. */
const rest = (store: Store<unknown>): void => {
  dormant.set(store.id!, store)
  if (dormant.size > DORMANT_STORES) dormant.delete(dormant.keys().next().value!)
}

/**
 * Free a keyed store nothing uses any more (no subscriber, no outside
 * listener, no read or write on its way): ever-changing keys must not pile
 * up. The last ones stay at hand, without timers or channels, so the key can
 * still be read and written by key.
 */
export function release(from: Store<unknown> | undefined): void {
  const store = from?.moved ?? from
  if (!store?.live || store.listeners.size > 0) return
  let watched = false
  eachWatcher(store, () => (watched = true))
  if (watched) return
  // what was typed last is written now
  void store.flush()
  // comes back here once the read or the write has landed
  if (store.busy()) return
  store.live = false
  store.asleep ||= 2
  store.dispose()
  stores.delete(store.id!)
  rest(store)
}

/** The keyed store for by-key calls, live or not. Without `from`: localStorage's, or the first one of the key. */
export const storeOf = (key: string, from?: StorageRef): Store<unknown> | undefined => {
  const id = storeId(key, from ?? {})
  const found = stores.get(id) ?? dormant.get(id)
  if (found || from) return found
  for (const map of [stores, dormant]) for (const store of map.values()) if (store.key === key) return store
  return undefined
}

/**
 * Called by a store that is read or set: one nothing uses comes back to life
 * for as long as that takes (its writes, its tabs), then it is freed again.
 */
export const revive = <T>(store: Store<T>): void => {
  if (!store.asleep) return
  // read by key again before it was freed: storage may have changed since
  if (store.live) return store.wake()
  register(store as Store<unknown>)
  queueMicrotask(() => release(store as Store<unknown>))
}

/** The store of a key while something uses it, or a render is about to. */
const liveStore = (key: string, from?: StorageRef): Store<unknown> | undefined => {
  const store = storeOf(key, from)
  return store?.asleep ? undefined : store
}

/**
 * Add a listener to a key, whichever store holds it now or later (selectors,
 * `subscribeSmartState`); returns its remover. Read the value with
 * `peekSmartState`. Does nothing on the server, where no store is shared.
 */
export const watchSmartState = (key: string, listener: () => void, from?: StorageRef): (() => void) => {
  if (!onClient()) return () => undefined
  const slot = from ? storeId(key, from) : key
  const known = storeOf(key, from)
  if (known) {
    register(known)
    known.asleep = 0
    known.sync()
  }
  // added last: the caller reads the value itself, and may not be told while it does
  const set = watchers.get(slot) ?? new Set()
  watchers.set(slot, set.add(listener))
  return () => {
    set.delete(listener)
    if (set.size === 0 && watchers.get(slot) === set) watchers.delete(slot)
    release(liveStore(key, from))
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
  for (const map of [stores, dormant]) {
    map.forEach((store) => {
      store.dispose()
      store.listeners.clear()
      store.live = false
      store.wake(true)
    })
  }
  for (const map of [stores, watchers, dormant]) map.clear()
  registry.held = false
  registry.config = {}
}

/**
 * The keyed store of `options`, created if needed. `peek`: a new one is not
 * registered (nor listening to the window) until something subscribes to it,
 * so a render that never commits leaves nothing behind.
 */
function keyedStore<T>(options: PersistOptions<T>, initialValue: T | (() => T), peek?: boolean): Store<T> {
  const { storageKey: key, storage: custom, storageType } = options
  const id = storeId(key, options)
  let store = (stores.get(id) ?? dormant.get(id)) as Store<T> | undefined
  const old = registry.full && store?.lite ? store : undefined
  const known = store && !store.asleep
  if (!store || old) {
    let storage: AsyncStorageLike | undefined
    try {
      storage = custom ?? webStorage(storageType)
    } catch (error) {
      report(options, key, error, 'read')
    }
    store = registry.create!(
      old ? old.initial : resolveInitial(initialValue),
      { ...old?.options, ...options },
      storage,
      key,
      id,
      true,
      old?.listeners
    )
    // made by the lite entry: this one takes its place, and its users
    old?.lite!(store)
  } else if (known) {
    store.options = { ...store.options, ...options }
    store.sync()
  }
  else {
    // nothing has used it since it was freed: as new
    store.initial = resolveInitial(initialValue)
    store.options = options
    store.wake(true)
    store.asleep = 0
  }
  // written inline, not in a variable: bundlers then drop it from production
  if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    const signature = signatureOf(options as StoreOptions<unknown>, initialValue)
    if (!known || old) {
      store.signature = signature
      if (custom && options.syncTabs === 'storage' && !/^(local|session):/.test(id)) {
        console.warn(`[smart-state] "${key}": syncTabs 'storage' never fires for a custom storage - use 'broadcast' (or true)`)
      }
      if (id.startsWith('#') && [...stores].some(([other, { key: theirs }]) => other !== id && other.startsWith('#') && theirs === key)) {
        console.warn(
          `[smart-state] "${key}" is used with two storage objects: two separate states. Create the storage once, or give it a name`
        )
      }
    } else if (store.signature?.some((part, i) => part !== undefined && signature[i] !== undefined && part !== signature[i])) {
      store.signature = []
      console.warn(
        `[smart-state] "${key}" is used with different options or initial values: ` +
          'they share one store, the first initial value wins, later options are merged in'
      )
    }
  }
  if (!peek) register(store as Store<unknown>)
  else if (!store.live) {
    rest(store as Store<unknown>)
    // the components of one render share it; a render that never commits leaves nothing
    queueMicrotask(() => {
      if (!store.live) store.asleep ||= 1
    })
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
  peek?: boolean
): SmartStore<T> | undefined {
  const persisted = persistOf(options)
  if (!persisted || !onClient()) return undefined
  const mine = attached as Store<T> | undefined
  const id = storeId(persisted.storageKey, persisted)
  const inline = mine?.key === persisted.storageKey && mine.id!.startsWith('#') && id.startsWith('#')
  if (mine && (mine.id === id || inline) && !mine.asleep && !mine.moved) {
    // another storage object: one made again by a render, or another account's
    if (persisted.storage !== mine.options.storage) {
      void mine.flush()
      queueMicrotask(() => mine.wake())
    }
    // Options changed on a re-render (a new onError closure, a toggled
    // syncTabs or writeDebounce…) apply from now on.
    if (mine.options !== persisted) mine.options = { ...mine.options, ...persisted }
    return mine
  }
  return keyedStore(persisted, initialValue, peek)
}

/**
 * A persisted store of one user only, not shared nor registered: a request's
 * own on the server, over a storage that reads that request (Nuxt's cookies).
 */
export function privateStore<T>(initialValue: T | (() => T), options: PersistOptions<T> & BindingOptions<T>): SmartStore<T> {
  return registry.create!(resolveInitial(initialValue), options, options.storage, options.storageKey, undefined, true)
}

/**
 * A store of one user only, in memory: no persistence, nothing shared.
 * `persisted`: it stands in for a persisted state where storage cannot be
 * read (the server), so it never reports itself hydrated.
 */
export function localStore<T>(initialValue: T | (() => T), persisted = false, options: BindingOptions<T> = {}): SmartStore<T> {
  return registry.create!(resolveInitial(initialValue), options as StoreOptions<T>, undefined, undefined, undefined, persisted)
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
  const store = keyedStore(options, initialValue, true)
  // the first state to use the key brings its own
  if (!store.live) store.asleep = 2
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
  return storeOf(storageKey, from)?.get() as T | undefined
}

/** `getSmartState`, once the stored value has been read. */
export function loadSmartState<K extends RegistryKey>(storageKey: K, from?: StorageRef): Promise<SmartStateRegistry[K] | undefined>
export function loadSmartState<T>(storageKey: string, from?: StorageRef): Promise<T | undefined>
export async function loadSmartState<T>(storageKey: string, from?: StorageRef): Promise<T | undefined> {
  const store = storeOf(storageKey, from)
  if (!store) return undefined
  // held meanwhile: freed, it would forget what it has just read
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
  ;(storeOf(storageKey, from) as Store<T> | undefined)?.set(next)
}

/** `reset()` a keyed smart state by key (no-op if nothing has used it yet, and always on the server). */
export function resetSmartState(storageKey: RegistryKey | (string & {}), from?: StorageRef): void {
  storeOf(storageKey, from)?.controls.reset()
}

/**
 * `clear()` a keyed smart state by key: remove the persisted entry and go
 * back to the initial value (no-op if nothing has used it yet, and always on
 * the server).
 */
export function clearSmartState(storageKey: RegistryKey | (string & {}), from?: StorageRef): void {
  storeOf(storageKey, from)?.controls.clear()
}

/** Every key a state has used in this page and not yet forgotten. */
export const smartStateKeys = (): string[] => [...new Set([...stores.values(), ...dormant.values()].map((store) => store.key!))]

/**
 * `clear()` every persisted state of the page (a logout), or those whose key
 * `match` accepts. With a configured `prefix` the entries of localStorage and
 * sessionStorage under it go too, used in this page or not.
 */
export function clearSmartStates(match: (storageKey: string) => boolean = () => true): void {
  for (const store of [...stores.values(), ...dormant.values()]) {
    if (match(store.key!)) store.controls.clear()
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

/**
 * Tell the states on `storage` that something else changed it (the URL on
 * back and forward, a server that pushes): they read it again.
 */
export const refreshStorage = (storage: AsyncStorageLike): void =>
  stores.forEach((store) => store.options.storage === storage && store.wake())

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
  let last: unknown = UNSET
  const unwatch = watchSmartState(
    storageKey,
    () => {
      const value = peekSmartState(storageKey, from)
      if (last === UNSET || Object.is(value, last)) return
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
): BoundSmartState<T> {
  return handle(initialValue, options, false)
}

function handle<T>(initialValue: T | (() => T), options: SmartStateOptions<T>, hold: boolean): BoundSmartState<T> {
  const store = (smartStore(initialValue, options) ?? localStore(initialValue, options.persist === true)) as Store<T>
  const removers = new Set<() => void>()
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
    ...store.controls,
    initial: store.initial,
    get: store.get,
    set: store.set,
    watch: (listener) => {
      const leave = store.subscribe(listener)
      store.get()
      return leave
    },
    subscribe,
    select: (selector, listener, isEqual = Object.is) => {
      let last = selector(store.get())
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
