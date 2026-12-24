// The options, controls and store every engine and binding agree on.
import type { AsyncStorageLike, DecodeOptions, StorageLike } from './envelope'

export type StorageType = 'local' | 'session'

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
  /** Called when the value expires (in an open tab, or found expired in storage). */
  onExpire?: () => void
  /**
   * Debounce storage writes by this many ms (0: one write per tick). Pending
   * writes flush when the page is hidden. A function is told when the last
   * write was and gives the time of the next one: `throttle(500)`.
   */
  writeDebounce?: number | ((lastWrite: number) => number)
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
  partialize?: Partialize<T>
}

/**
 * What to keep of a value. `merge` is how it is laid back over the initial
 * value when `mergeDefaults` does not say (`pick` and `omit` bring theirs).
 */
export interface Partialize<T> {
  (value: T): Partial<T>
  merge?: (stored: T, defaults: T) => T
}

export interface EphemeralOptions extends CommonOptions {
  persist?: false
}

export type SmartStateOptions<T> = PersistOptions<T> | EphemeralOptions

/** What the lite engine takes; the full one takes it too. */
export type LiteOptions<T> =
  | EphemeralOptions
  | (Pick<PersistOptions<T>, 'persist' | 'storageKey' | 'storageType' | 'onError' | 'serializer'> & {
      storage?: StorageLike
      syncTabs?: boolean | 'storage'
    })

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
  /** Resolves with the first hydration (never on the server). */
  whenHydrated: () => Promise<void>
  /**
   * Whether what is set outlives the page: false without persistence, where
   * storage is blocked (private browsing, a sandboxed frame), after a write
   * failed (quota) until one lands, and on the server.
   */
  persistent: () => boolean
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
  readonly touch: () => void
  /** What storage holds, as far as this store knows (undefined: not read yet). */
  readonly raw: () => string | null | undefined
}

/**
 * Options only bindings pass: `fresh` gives a new copy of the initial value
 * wherever the store would hand out the initial value itself, for bindings
 * whose state is mutated in place and must never alias the defaults.
 */
export interface BindingOptions<T> {
  fresh?: () => T
}

export type StoreOptions<T> = Omit<Partial<PersistOptions<T>>, 'persist'>

export interface Store<T> extends SmartStore<T> {
  initial: T
  options: StoreOptions<T>
  /** storage and key; keyed stores only */
  readonly id: string | undefined
  readonly key: string | undefined
  readonly listeners: Set<() => void>
  /** in the map of live stores: used by something */
  live?: boolean
  /**
   * Used by nobody: whoever takes the key next brings its own initial value
   * and options. 1: made by a render that has not committed; 2: freed.
   */
  asleep?: 0 | 1 | 2 | undefined
  /** Open or close the channel, as its users and options ask. */
  readonly sync: () => void
  /** Write what is due now; resolves when it has landed. */
  readonly flush: () => Promise<void>
  /** Another tab wrote this raw value. */
  readonly heard: (raw: string | null) => void
  /** A read or a write is on its way, or held: too early to free the store. */
  readonly busy: () => boolean
  /** Write what was held back while the page was paused. */
  readonly release: () => void
  /** Read storage again if it was read before; `forget`: start over from the initial value. */
  readonly wake: (forget?: boolean) => void
  /** Drop everything: timers, channel, what is due (`resetStores`). */
  readonly dispose: () => void
  signature?: Array<string | undefined>
  /** On the lite engine: hands its place and users to a full store, then `moved`. */
  lite?: (to: Store<T>) => void
  moved?: Store<T>
}

/** Which storage a key is meant in, for by-key calls. */
export interface StorageRef {
  storageType?: StorageType
  storage?: AsyncStorageLike
}

/** What makes a store: the full engine (engine.ts) or the lite one (lite-engine.ts). */
export type StoreFactory = <T>(
  initial: T,
  options: StoreOptions<T>,
  storage?: AsyncStorageLike,
  key?: string,
  id?: string,
  persisted?: boolean,
  /** of the store it takes over from */
  listeners?: Set<() => void>
) => Store<T>
