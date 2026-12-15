// What the conformance suite needs from an adapter: mount a smart state the
// way the framework does, read it, set it, and unmount it.
import type {
  AsyncStorageLike,
  Serializer
} from '@smart-state/core'

/** The options every adapter takes under the same names. */
export interface Options<T> {
  persist?: boolean
  storageKey?: string
  storageType?: 'local' | 'session'
  storage?: AsyncStorageLike
  serializer?: Serializer<T>
  partialize?: (value: T) => Partial<T>
  syncTabs?: boolean | 'storage' | 'broadcast'
  ttl?: number
  writeDebounce?: number
  version?: number
  migrate?: (value: unknown, fromVersion: number) => T | undefined
  parse?: (value: unknown) => T
  schema?: import('@smart-state/core').StandardSchemaV1<unknown, T>
  onError?: (error: unknown, context: 'read' | 'write' | 'sync') => void
}

export interface Mounted<T> {
  /** The value the framework renders now. */
  get: () => T
  /** Set through the adapter's setter, and let the framework settle. */
  set: (next: T | ((current: T) => T)) => Promise<void>
  reset: () => Promise<void>
  clear: () => Promise<void>
  flush: () => Promise<void>
  /** Let pending framework work (watchers, effects) run. */
  settle: () => Promise<void>
  unmount: () => Promise<void>
}

export interface Adapter {
  name: 'react' | 'vue' | 'nuxt' | 'solid' | 'svelte' | 'vanilla'
  mount: <T>(initial: T, options: Options<T>) => Mounted<T>
}
