// The composables on the lite engine: what `smartState: { lite: true }` in
// nuxt.config auto-imports. No ttl, versions, validation, debounce,
// BroadcastChannel or async storage.
import { useState, type UseStateLiteOptions, type UseStateReturn } from '@smart-state/vue/lite'
import { useLite } from '@smart-state/core/internal'
import { useNuxtSmartState } from './state'
import type { StorageKeySource } from '@smart-state/vue'

export { cookieStorage } from '@smart-state/core'
export {
  clearSmartState,
  clearSmartStates,
  configureSmartState,
  declareSmartState,
  getSmartState,
  pauseSmartStates,
  refreshStorage,
  resetSmartState,
  resumeSmartStates,
  setSmartState,
  smartStateKeys,
  subscribeSmartState,
  useSmartHydrated,
  useSmartSelector
} from '@smart-state/vue/lite'
export type {
  CookieStorageOptions,
  Serializer,
  SetState,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike,
  UseStateControls,
  UseStateReturn
} from '@smart-state/vue'
export type { SmartStateConfig, SmartStateDefaults } from './shared'

export type UseSmartStateOptions<T> = Omit<UseStateLiteOptions<T>, 'storageKey'> & {
  storageKey?: StorageKeySource
  /** The payload slot of the server's value; false: do not transfer it. Default: the storageKey. */
  payloadKey?: string | false
}
export type UseSmartStateReactiveOptions<T> = UseSmartStateOptions<T>

export function useSmartState<T>(
  initial: T | (() => T),
  options: UseSmartStateOptions<T> = {}
): UseStateReturn<T> {
  useLite()
  return useNuxtSmartState(useState as Parameters<typeof useNuxtSmartState>[0], initial, options as UseSmartStateReactiveOptions<T>)
}
