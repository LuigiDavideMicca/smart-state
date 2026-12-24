// @smart-state/vue: the Vue binding of the smart-state family. The engine
// (keyed stores, persistence, sync, TTL…) is @smart-state/core's.
export * from './useState'
/** The name the other bindings of the family use. */
export { useState as useSmartState } from './useState'
export * from './plugin'
export { useSmartHydrated, useSmartSelector } from './selector'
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
