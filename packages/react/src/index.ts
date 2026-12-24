// @smart-state/react: the React binding of the smart-state family. The engine
// (keyed stores, persistence, sync, TTL…) lives in @smart-state/core; this is
// the hook over it. Built with a 'use client' banner.
import type { SmartStateOptions } from '@smart-state/core'
import { useFull } from '@smart-state/core/internal'
import { useBoundState, type SmartStateReturn } from './hooks'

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
  SmartState,
  SmartStateConfig,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike,
  StorageRef
} from '@smart-state/core'
export { useSmartHydrated, useSmartSelector } from './hooks'
export type { SmartStateReturn } from './hooks'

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
  useFull()
  return useBoundState(initialValue, options)
}
