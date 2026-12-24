// @smart-state/solid: the Solid binding of the smart-state family, over the
// framework-free store of @smart-state/core.
import { useFull } from '@smart-state/core/internal'
import { createBoundState, type SmartSignal, type SolidSmartStateOptions } from './signals'

export {
  clearSmartState,
  clearSmartStates,
  configureSmartState,
  cookieStorage,
  declareSmartState,
  fallbackStorage,
  getSmartState,
  loadSmartState,
  memoryStorage,
  mergeDeep,
  migrations,
  omit,
  pauseSmartStates,
  pick,
  readSmartCookie,
  readSmartCookieAsync,
  refreshStorage,
  resetSmartState,
  resumeSmartStates,
  setSmartState,
  shallowEqual,
  smartStateKeys,
  subscribeSmartState,
  throttle
} from '@smart-state/core'
export type {
  AsyncStorageLike,
  CookieStorageOptions,
  DecodeOptions,
  EphemeralOptions,
  ErrorContext,
  MigrationSteps,
  Partialize,
  PathOf,
  PersistOptions,
  RegistryKey,
  Serializer,
  SetSmartState,
  SmartStateConfig,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike,
  StorageRef
} from '@smart-state/core'
export { createSmartHydrated, createSmartSelector } from './signals'
export type { SmartSignal, SmartSignalControls, SolidSmartStateOptions } from './signals'

/**
 * A signal that remembers: persistent, shared by key with every other user in
 * this tab (any framework), synced across tabs, with TTL, versioned
 * migrations, validation and debounced writes.
 *
 * SSR-safe: the server renders the initial value and never touches storage;
 * while hydrating, the client renders the initial value too and switches to
 * the stored one once mounted. Client-only renders read storage at once.
 * Inside a component or root, the subscription ends with its owner.
 */
export function createSmartState<T>(
  initialValue: T | (() => T),
  options: SolidSmartStateOptions<T> = {}
): SmartSignal<T> {
  useFull()
  return createBoundState(initialValue, options)
}
