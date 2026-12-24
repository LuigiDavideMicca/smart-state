// @smart-state/svelte: the Svelte 5 binding of the smart-state family, over
// the framework-free store of @smart-state/core.
import type { SmartStateOptions } from '@smart-state/core'
import { useFull } from '@smart-state/core/internal'
import { SmartState } from './state'

export {
  clearSmartState,
  clearSmartStates,
  configureSmartState,
  cookieStorage,
  createSmartState,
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
export { smartHydrated, smartSelector, SmartState } from './state'
export type { SmartSelection } from './state'

/**
 * A reactive value that remembers: persistent, shared by key with every other
 * user in this tab (any framework), synced across tabs, with TTL, versioned
 * migrations, validation and debounced writes. On the server it renders the
 * initial value and never touches storage.
 *
 * ```svelte
 * <script>
 *   import { smartState } from '@smart-state/svelte'
 *   const theme = smartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
 * </script>
 * <button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>
 *   {theme.current}
 * </button>
 * ```
 */
export function smartState<T>(initialValue: T | (() => T), options: SmartStateOptions<T> = {}): SmartState<T> {
  useFull()
  return new SmartState(initialValue, options)
}
