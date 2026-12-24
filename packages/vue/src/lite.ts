// @smart-state/vue/lite: the same composables on the lite engine: a value, a
// sync storage, tabs over the `storage` event. No ttl, versions, validation,
// debounce, BroadcastChannel or async storage. If anything in the page uses the
// main entry, every state runs on the full engine.
import { useLite } from '@smart-state/core/internal'
import type { StorageLike } from '@smart-state/core'
import { useBoundState, type UseStateReactiveOptions, type UseStateReturn } from './binding'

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
export type { SetState, StorageKeySource, UseStateControls, UseStateReturn } from './binding'
export { useSmartHydrated, useSmartSelector } from './selector'

export interface UseStateLiteOptions<T>
  extends Pick<
    UseStateReactiveOptions<T>,
    'persist' | 'storageKey' | 'storageType' | 'serializer' | 'onError' | 'shallow' | 'deepWatch' | 'hydrate'
  > {
  storage?: StorageLike
  syncTabs?: boolean | 'storage'
}

/** `useState` on the lite engine. */
export function useState<T>(initialValue: T | (() => T), options: UseStateLiteOptions<T> = {}): UseStateReturn<T> {
  useLite()
  return useBoundState(initialValue, options)
}
export { useState as useSmartState }
