// @smart-state/vue: the Vue binding of the smart-state family. The engine
// (keyed stores, persistence, sync, TTL…) is @smart-state/core's.
export * from './useState'
export * from './cookieStorage'
export * from './plugin'
export { useSmartSelector } from './selector'
export {
  clearSmartState,
  getSmartState,
  resetSmartState,
  setSmartState,
  subscribeSmartState
} from '@smart-state/core'
export type {
  RegistryKey,
  SmartStateRegistry
} from '@smart-state/core'
