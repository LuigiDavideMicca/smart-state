// @smart-state/core/lite: the same states on an engine a third smaller. A value,
// a sync storage, tabs over the `storage` event, by-key access. No ttl,
// versions, validation, debounce, BroadcastChannel or async storage.
//
// The stores are shared with the main entry: if anything in the page imports
// that one, every state runs on the full engine.
export { createSmartState, declareSmartState } from './use-lite'
export {
  clearSmartState,
  clearSmartStates,
  configureSmartState,
  getSmartState,
  pauseSmartStates,
  refreshStorage,
  resetSmartState,
  resumeSmartStates,
  setSmartState,
  smartStateKeys,
  subscribeSmartState
} from './keyed'
export type { SmartState } from './keyed'
export { isClient } from './registry'
export type {
  LiteOptions,
  SetSmartState,
  SmartStateControls,
  SmartStateRegistry,
  StorageRef
} from './types'
export type { Serializer, StorageLike } from './envelope'
