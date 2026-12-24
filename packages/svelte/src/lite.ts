// @smart-state/svelte/lite: the same states on the lite engine: a value, a
// sync storage, tabs over the `storage` event. No ttl, versions, validation,
// debounce, BroadcastChannel or async storage. If anything in the page uses the
// main entry, every state runs on the full engine.
import { useLite, type LiteOptions } from '@smart-state/core/internal'
import { SmartState } from './state'

export {
  clearSmartState,
  clearSmartStates,
  configureSmartState,
  createSmartState,
  declareSmartState,
  getSmartState,
  pauseSmartStates,
  refreshStorage,
  resetSmartState,
  resumeSmartStates,
  setSmartState,
  smartStateKeys,
  subscribeSmartState
} from '@smart-state/core/lite'
export type {
  LiteOptions,
  Serializer,
  SetSmartState,
  SmartStateControls,
  SmartStateRegistry,
  StorageLike,
  StorageRef
} from '@smart-state/core/lite'
export { smartHydrated, smartSelector, SmartState } from './state'
export type { SmartSelection } from './state'

/** `smartState` on the lite engine. */
export function smartState<T>(initialValue: T | (() => T), options: LiteOptions<T> = {}): SmartState<T> {
  useLite()
  return new SmartState(initialValue, options)
}
