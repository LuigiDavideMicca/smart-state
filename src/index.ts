import { useCallback, useRef, useSyncExternalStore } from 'react'

type StorageType = 'local' | 'session'

export interface Serializer<T> {
  read: (raw: string) => T
  write: (value: T) => string
}

/** Minimal synchronous storage contract; `localStorage`-compatible. */
export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export type StandardSchemaResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<{ readonly message: string }> }

/** Minimal Standard Schema v1 interface (standardschema.dev), vendored to stay dependency-free. */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown
    ) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>
  }
}

/**
 * Augment this interface to get fully typed keys in `getSmartState`,
 * `setSmartState`, `subscribeSmartState` and `useSmartSelector`:
 *
 * ```ts
 * declare module 'smart-state' {
 *   interface SmartStateRegistry { theme: 'light' | 'dark' }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SmartStateRegistry {}

type RegistryKey = keyof SmartStateRegistry & string

interface CommonOptions {
  /** Called instead of `console.warn` when reading, writing or syncing fails. */
  onError?: (error: unknown, context: 'read' | 'write' | 'sync') => void
}

/** Options that shape how a persisted value is decoded; shared by the hook and `readSmartCookie`. */
export interface DecodeOptions<T> {
  /** Custom (de)serialization; defaults to JSON (so NaN, Date, Map, Set… need one). */
  serializer?: Serializer<T>
  /** Validate untrusted data from storage or other tabs: return the value or throw. */
  parse?: (value: unknown) => T
  /**
   * Standard Schema (zod 4, valibot, arktype…) run on hydration and cross-tab
   * data; invalid values fall back to the initial value. Wins over `parse`.
   * Sync schemas only: async validation is rejected at runtime.
   */
  schema?: StandardSchemaV1<unknown, T>
  /** Schema version of the persisted value. Bump it when the shape changes. */
  version?: number
  /**
   * Upgrade values persisted with an older version; return undefined to discard
   * them. A value with a newer version is never passed here: the initial value
   * is used, `onError` is called and storage keeps it until the next write.
   */
  migrate?: (value: unknown, fromVersion: number) => T | undefined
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

export type SmartStateReturn<T> = [T, SetSmartState<T>, SmartStateControls]

/** Same persisted envelope as vue-smart-state: state is shareable across frameworks. */
interface Envelope {
  __vss: 1
  value: string
  expires?: number
  v?: number
}

const isEnvelope = (parsed: unknown): parsed is Envelope =>
  typeof parsed === 'object' &&
  parsed !== null &&
  (parsed as { __vss?: unknown }).__vss === 1 &&
  typeof (parsed as { value?: unknown }).value === 'string'

type StoreOptions<T> = Omit<Partial<PersistOptions<T>>, 'persist'>

interface Store<T> {
  readonly initial: T
  readonly key: string | undefined
  options: StoreOptions<T>
  readonly listeners: Set<() => void>
  readonly get: () => T
  readonly set: SetSmartState<T>
  readonly controls: SmartStateControls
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

const isClient = typeof window !== 'undefined'

let dev = false
try {
  dev = process.env.NODE_ENV !== 'production'
} catch {
  // no `process` and no bundler replacement: treat as production
}

const stores = new Map<string, Store<unknown>>()
const primary = new Map<string, Store<unknown>>()
const watchers = new Map<string, Set<() => void>>()
/** Options and initial value of keyed stores freed from memory, to read or write their key later. */
const remembered = new Map<string, { options: PersistOptions<unknown>; initial: unknown }>()

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json: Serializer<any> = { read: (raw) => JSON.parse(raw) as unknown, write: (value) => JSON.stringify(value) }

const resolveNext = <T>(next: T | ((current: T) => T), current: T): T =>
  typeof next === 'function' ? (next as (current: T) => T)(current) : next

const resolveInitial = <T>(initial: T | (() => T)): T =>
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

const persistOf = <T>(options: SmartStateOptions<T>): PersistOptions<T> | undefined =>
  options.persist === true ? options : undefined

/**
 * `null`: expired envelope; `undefined`: discarded by version/migrate. Throws on
 * invalid data. `migrated`: `migrate` upgraded it, so storage holds an old shape.
 */
function decode<T>(
  raw: string,
  options: DecodeOptions<T> & { mergeDefaults?: PersistOptions<T>['mergeDefaults'] },
  initial?: T
): { value: T; expires: number | undefined; migrated: boolean } | null | undefined {
  let payload = raw
  let fromVersion = 0
  let expires: number | undefined
  let value: unknown
  let migrated = false
  // A plain JSON value is parsed once: the envelope probe doubles as the read.
  let parsed = false
  try {
    value = JSON.parse(raw)
    parsed = true
    if (isEnvelope(value)) {
      expires = value.expires
      if (expires !== undefined && Date.now() > expires) return null
      payload = value.value
      fromVersion = value.v ?? 0
      parsed = false
    }
  } catch {
    // plain legacy value: fall through with version 0
  }
  if (!parsed || options.serializer) value = (options.serializer ?? json).read(payload)
  const { version, schema, migrate, parse, mergeDefaults: merge } = options
  if (version !== undefined && fromVersion !== version) {
    // Written by a newer release (then rolled back): never downgrade it.
    if (fromVersion > version) throw new Error(`stored value has version ${fromVersion}, newer than ${version}`)
    if (!migrate) return undefined
    value = migrate(value, fromVersion)
    if (value === undefined) return undefined
    migrated = true
  }
  if (schema) {
    const result = schema['~standard'].validate(value)
    if (result instanceof Promise) {
      console.error('[smart-state] async schema validation is not supported; using the initial value')
      return undefined
    }
    if (result.issues) {
      throw new Error(`schema rejected stored value: ${result.issues.map((issue) => issue.message).join('; ')}`)
    }
    value = result.value
  } else if (parse) {
    value = parse(value)
  }
  if (merge !== undefined && merge !== false && isPlainObject(value) && isPlainObject(initial)) {
    value = merge === true ? { ...initial, ...value } : merge(value as T, initial as T)
  }
  return { value: value as T, expires, migrated }
}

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

  const onError = (error: unknown, context: 'read' | 'write' | 'sync'): void =>
    store.options.onError
      ? store.options.onError(error, context)
      : console.warn(`[smart-state] ${context} failed${key ? ` for key "${key}"` : ''}`, error)

  const watched = (): Set<() => void> | undefined =>
    key !== undefined && primary.get(key) === store ? watchers.get(key) : undefined

  const notify = (): void => {
    store.listeners.forEach((listener) => listener())
    watched()?.forEach((listener) => listener())
  }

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
        const decoded = decode(raw, store.options, initial)
        if (decoded === null && storage && key !== undefined) {
          storage.removeItem(key)
          raw = null
        } else if (decoded) {
          next = decoded.value
          expires = decoded.expires
          migrated = decoded.migrated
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
    const { serializer = json, ttl, version } = store.options
    const written = serializer.write(current)
    if (ttl === undefined && version === undefined) return written
    const envelope: Envelope = { __vss: 1, value: written }
    if (ttl !== undefined) envelope.expires = expiresAt ?? Date.now() + ttl
    if (version !== undefined) envelope.v = version
    return JSON.stringify(envelope)
  }

  const writeNow = (broadcast = true): void => {
    if (!storage || key === undefined) return
    try {
      const raw = value === undefined ? null : encode(value)
      if (raw === lastWritten) return
      if (raw === null) storage.removeItem(key)
      else storage.setItem(key, raw)
      lastWritten = raw
      if (broadcast) channel?.postMessage(raw)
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
        } catch (error) {
          onError(error, 'write')
        }
        lastWritten = null
        track(undefined)
        notify()
      },
      flush: () => store.flush()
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
        // key must not hear it (vue-smart-state uses the same names).
        channel = new BroadcastChannel(`vss:${session ? 'session:' : ''}${key as string}`)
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
    pause: disarm,
    resume: () => {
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
  return store
}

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
  if (!dev) return undefined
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
 * Free a keyed store nothing uses any more (no component, no outside
 * listener, no pending write): ever-changing keys must not pile up. Its
 * options and initial value are remembered so the key can still be read and
 * written from outside React.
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
  remembered.set(key, { options: store.options as PersistOptions<unknown>, initial: store.initial })
  for (const other of stores.values()) {
    if (other.key === key) {
      primary.set(key, other)
      break
    }
  }
}

/** A component subscribing to a store that was freed in between (StrictMode, Activity): bring it back. */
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

/** The keyed store for outside-React calls, recreated from remembered options if it was freed. */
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

/** Add an outside listener (selector or subscribeSmartState) to a key; returns its remover. */
const watch = (key: string, listener: () => void): (() => void) => {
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

function keyedStore<T>(options: PersistOptions<T>, initialValue: T | (() => T)): Store<T> {
  const { storageKey: key, storage: custom, storageType } = options
  const id = storeId(options as PersistOptions<unknown>)
  let store = stores.get(id) as Store<T> | undefined
  const signature = signatureOf(options as StoreOptions<unknown>, initialValue)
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
    if (signature !== store.signature && !store.warned) {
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
 * React's useState, grown up: persistent, shared across components and tabs,
 * with TTL, versioned migrations, runtime validation, debounced writes and
 * custom serializers. SSR-safe (Next.js included): the server renders the
 * initial value of each render, never shared between requests; hydration
 * renders the initial value too and switches to the stored one right after.
 * Client-only renders read storage synchronously, with no flash.
 */
export function useSmartState<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T> = {}
): SmartStateReturn<T> {
  const local = useRef<Store<T>>(undefined)
  const attached = useRef<Store<T>>(undefined)
  const persisted = persistOf(options)
  const key = persisted?.storageKey

  let store: Store<T>
  if (persisted && isClient) {
    const existing = stores.get(storeId(persisted as PersistOptions<unknown>)) as Store<T> | undefined
    if (existing && existing === attached.current) {
      // Options changed on a re-render (a new onError closure, a toggled
      // syncTabs or writeDebounce…) apply from this render on.
      existing.options = { ...existing.options, ...persisted }
      store = existing
    } else store = attached.current = keyedStore(persisted, initialValue)
  } else {
    store = local.current ??= createStore(resolveInitial(initialValue), {})
  }

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const target = adopt(store)
      target.listeners.add(onStoreChange)
      target.sync()
      return () => {
        target.listeners.delete(onStoreChange)
        // The last component using the store is gone: write what it typed
        // now, then free the store if nothing else uses it.
        if (target.listeners.size === 0) target.flush()
        target.sync()
        release(target as Store<unknown>)
      }
    },
    // A new syncTabs mode resubscribes, so the channel opens or closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, persisted?.syncTabs]
  )

  const value = useSyncExternalStore(subscribe, store.get, () => store.initial)

  return [value, store.set, store.controls]
}

/**
 * Subscribe to a slice of a keyed smart state: the component re-renders only
 * when the selected value changes (per `isEqual`, `Object.is` by default).
 * Works before the owning `useSmartState` mounts (the selector sees `undefined`
 * until then). Inline selectors are fine: the latest one is always used.
 */
export function useSmartSelector<K extends RegistryKey, S>(
  storageKey: K,
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
export function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
export function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is
): S {
  const cache = useRef<{ value: S }>(undefined)

  const subscribe = useCallback(
    (onStoreChange: () => void) => watch(storageKey, onStoreChange),
    [storageKey]
  )

  const select = (value: unknown): S => {
    const selected = selector(value as T | undefined)
    if (!cache.current || !isEqual(cache.current.value, selected)) cache.current = { value: selected }
    return cache.current.value
  }

  return useSyncExternalStore(
    subscribe,
    () => select(primary.get(storageKey)?.get()),
    // On the server and while hydrating a selector sees undefined: a
    // module-level registry of initial values, cleared in a microtask, leaked
    // one request's value into the next render of the same tick and diverged
    // from the client inside a Suspense boundary that resumed later (found by
    // the verifier of the previous fix). It updates right after hydration.
    () => select(undefined)
  )
}

/**
 * Read a keyed smart state outside React (undefined if no component has used
 * it yet, and always on the server). Once no component uses the key any more,
 * the value is read from storage with the key's last options.
 */
export function getSmartState<K extends RegistryKey>(storageKey: K): SmartStateRegistry[K] | undefined
export function getSmartState<T>(storageKey: string): T | undefined
export function getSmartState<T>(storageKey: string): T | undefined {
  return withStore(storageKey, (store) => store.get()) as T | undefined
}

/** Write a keyed smart state outside React (no-op if no component has used it yet, and always on the server). */
export function setSmartState<K extends RegistryKey>(
  storageKey: K,
  next: SmartStateRegistry[K] | ((current: SmartStateRegistry[K]) => SmartStateRegistry[K])
): void
export function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
export function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void {
  withStore(storageKey, (store) => (store as Store<T>).set(next))
}

/** `reset()` a keyed smart state outside React (no-op if no component has used it yet, and always on the server). */
export function resetSmartState(storageKey: RegistryKey | (string & {})): void {
  withStore(storageKey, (store) => store.controls.reset())
}

/**
 * `clear()` a keyed smart state outside React: remove the persisted entry and
 * go back to the initial value (no-op if no component has used it yet, and
 * always on the server).
 */
export function clearSmartState(storageKey: RegistryKey | (string & {})): void {
  withStore(storageKey, (store) => store.controls.clear())
}

/**
 * Listen to a keyed smart state outside React. Works before any component
 * uses the key. Returns an unsubscribe function.
 */
export function subscribeSmartState<K extends RegistryKey>(
  storageKey: K,
  listener: (value: SmartStateRegistry[K]) => void
): () => void
export function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void
export function subscribeSmartState<T>(
  storageKey: string,
  listener: (value: T) => void
): () => void {
  let last: unknown
  const wrapped = (): void => {
    const value = primary.get(storageKey)?.get()
    if (Object.is(value, last)) return
    last = value
    listener(value as T)
  }
  const unwatch = watch(storageKey, wrapped)
  last = primary.get(storageKey)?.get()
  return unwatch
}

export interface CookieStorageOptions {
  /** Days until the cookie expires. Default: 365. */
  days?: number
  /** Cookie path. Default: `/`. */
  path?: string
  /** Cookie domain, e.g. `.example.com` to share it with subdomains. Default: the current host. */
  domain?: string
  /** SameSite attribute. Default: `lax`. */
  sameSite?: 'lax' | 'strict' | 'none'
  /** Secure attribute. Default: true when `sameSite` is `none`. */
  secure?: boolean
}

const COOKIE_LIMIT = 4096

const cookieValue = (cookies: string, key: string): string | null => {
  const prefix = `${encodeURIComponent(key)}=`
  for (const part of cookies.split(';')) {
    const cookie = part.trim()
    if (cookie.startsWith(prefix)) {
      try {
        return decodeURIComponent(cookie.slice(prefix.length))
      } catch {
        return null
      }
    }
  }
  return null
}

/**
 * A `StorageLike` over `document.cookie`, so the server can read the value too
 * (see `readSmartCookie`). SSR-safe: without a `document`, reads return null
 * and writes no-op. Values over the 4 KB cookie limit throw, so `onError` fires.
 */
export function cookieStorage(options: CookieStorageOptions = {}): StorageLike {
  const { days = 365, path = '/', domain, sameSite = 'lax', secure = sameSite === 'none' } = options
  const write = (key: string, value: string, expires: Date): void => {
    if (typeof document === 'undefined') return
    const pair = `${encodeURIComponent(key)}=${encodeURIComponent(value)}`
    if (pair.length > COOKIE_LIMIT) {
      throw new Error(`cookie "${key}" exceeds ${COOKIE_LIMIT} bytes`)
    }
    document.cookie =
      `${pair}; expires=${expires.toUTCString()}; path=${path}` +
      `${domain ? `; domain=${domain}` : ''}; samesite=${sameSite}${secure ? '; secure' : ''}`
  }
  return {
    getItem: (key) => (typeof document === 'undefined' ? null : cookieValue(document.cookie, key)),
    setItem: (key, value) => write(key, value, new Date(Date.now() + days * 86_400_000)),
    removeItem: (key) => write(key, '', new Date(0))
  }
}

/**
 * Read a value written by `cookieStorage` on the server, from a raw `Cookie`
 * request header. Understands the ttl/version envelope and runs the same
 * `serializer`/`version`/`migrate`/`schema`/`parse` pipeline as the hook.
 * Returns undefined when the cookie is missing, expired or invalid.
 */
export function readSmartCookie<K extends RegistryKey>(
  cookieHeader: string | null | undefined,
  storageKey: K,
  options?: DecodeOptions<SmartStateRegistry[K]>
): SmartStateRegistry[K] | undefined
export function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>
): T | undefined
export function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): T | undefined {
  const raw = cookieHeader ? cookieValue(cookieHeader, storageKey) : null
  if (raw === null) return undefined
  try {
    return decode(raw, options)?.value
  } catch {
    return undefined
  }
}
