// @smart-state/react/lite: the same hooks on the lite engine: a value, a sync
// storage, tabs over the `storage` event. No ttl, versions, validation,
// debounce, BroadcastChannel or async storage. If anything in the page uses the
// main entry, every state runs on the full engine.
import { useLite, type LiteOptions } from '@smart-state/core/internal'
import { useBoundState, type SmartStateReturn } from './hooks'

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
  SmartState,
  SmartStateControls,
  SmartStateRegistry,
  StorageLike,
  StorageRef
} from '@smart-state/core/lite'
export { useSmartHydrated, useSmartSelector } from './hooks'
export type { SmartStateReturn } from './hooks'

/** `useSmartState` on the lite engine. */
export function useSmartState<T>(initialValue: T | (() => T), options: LiteOptions<T> = {}): SmartStateReturn<T> {
  useLite()
  return useBoundState(initialValue, options)
}
