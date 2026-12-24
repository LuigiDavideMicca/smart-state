import { useState, type UseStateReturn } from '@smart-state/vue'
import { useFull } from '@smart-state/core/internal'
import { useNuxtSmartState, type UseSmartStateReactiveOptions } from './state'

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
  migrations,
  omit,
  pauseSmartStates,
  pick,
  refreshStorage,
  resetSmartState,
  resumeSmartStates,
  setSmartState,
  shallowEqual,
  smartStateKeys,
  subscribeSmartState,
  throttle,
  useSmartHydrated,
  useSmartSelector
} from '@smart-state/vue'
export type {
  CookieStorageOptions,
  Serializer,
  SetState,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike,
  UseStateControls,
  UseStateOptions,
  UseStateReturn
} from '@smart-state/vue'
export type { SmartStateConfig, SmartStateDefaults } from './shared'
export type { UseSmartStateOptions, UseSmartStateReactiveOptions } from './state'

export function useSmartState<T>(
  initial: T | (() => T),
  options: UseSmartStateReactiveOptions<T> = {}
): UseStateReturn<T> {
  useFull()
  return useNuxtSmartState(useState, initial, options)
}
