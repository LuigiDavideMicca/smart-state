// The main entry's engine, installed by the calls that need it and not on
// import: an app that only takes `cookieStorage` from the entry gets no engine.
import { createStore } from './engine'
import { createSmartState as create, declareSmartState as declare, type SmartState } from './keyed'
import { registry } from './registry'
import type { PersistOptions, SmartStateOptions } from './types'

/** Install the full engine: what each adapter's main entry does. */
export const useFull = (): void => {
  registry.create = createStore
  registry.full = true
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
export function createSmartState<T>(initialValue: T | (() => T), options: SmartStateOptions<T> = {}): SmartState<T> {
  useFull()
  return create(initialValue, options)
}

/**
 * Let by-key calls use a key before any state does: `setSmartState` in a
 * router guard, `getSmartState` in an API client.
 */
export function declareSmartState<T>(initialValue: T | (() => T), options: PersistOptions<T>): void {
  useFull()
  declare(initialValue, options)
}
