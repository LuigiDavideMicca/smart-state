// What every copy of the engine in one page shares. An app can load the ESM
// and the CJS build, or two bundles that each carry the core: a key must be
// one store all the same.
import type { ErrorContext, PersistOptions, Store, StoreFactory } from './types'

/** Settings of every persisted state; see `configureSmartState`. */
export interface SmartStateConfig {
  /** Put before every storage key: `app:` stores `theme` under `app:theme`. */
  prefix?: string
  /** For states without an `onError` of their own. */
  onError?: (error: unknown, context: ErrorContext, storageKey: string) => void
  /**
   * Whether this is a browser. Set it to true in a Web Worker, which has no
   * `window`, to persist there with a storage of its own (IndexedDB). Never on
   * a server: states would be shared between requests.
   */
  client?: boolean
}

export interface Remembered {
  options: PersistOptions<unknown>
  initial: unknown
}

interface Registry {
  /** by id: storage and key */
  stores: Map<string, Store<unknown>>
  /** the id a bare key stands for: the first store that used it */
  primary: Map<string, string>
  /** listeners by bare key or by id, whichever store holds it now or later */
  watchers: Map<string, Set<() => void>>
  /** options and initial value of freed stores, by id */
  remembered: Map<string, Remembered>
  /** stores met in a render that has not committed yet */
  peeked: Map<string, Store<unknown>>
  /** listeners of every keyed change (devtools) */
  changes: Set<(key: string, value: unknown) => void>
  /** ids of custom storages without a name */
  storageIds: WeakMap<object, string>
  storageCount: number
  /** the engine installed: the full one wins over the lite one */
  create: StoreFactory | undefined
  full: boolean
  config: SmartStateConfig
  /** persistence held for the whole page (no consent yet) */
  held: boolean
  listening: boolean
}

const slot = Symbol.for('@smart-state/core@1.1')
const shared = globalThis as unknown as Record<symbol, Registry | undefined>

export const registry: Registry = (shared[slot] ??= {
  stores: new Map(),
  primary: new Map(),
  watchers: new Map(),
  remembered: new Map(),
  peeked: new Map(),
  changes: new Set(),
  storageIds: new WeakMap(),
  storageCount: 0,
  create: undefined,
  full: false,
  config: {},
  held: false,
  listening: false
})

/** Whether this runs in a browser (or a DOM test environment). */
export const isClient: boolean = typeof window !== 'undefined'

/** `isClient`, or a worker that said it is one. */
export const onClient = (): boolean => isClient || registry.config.client === true
