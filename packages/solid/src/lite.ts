// @smart-state/solid/lite: the same signals on the lite engine: a value, a
// sync storage, tabs over the `storage` event. No ttl, versions, validation,
// debounce, BroadcastChannel or async storage. If anything in the page uses the
// main entry, every state runs on the full engine.
import type { Accessor } from 'solid-js'
import { useLite, type LiteOptions } from '@smart-state/core/internal'
import { createBoundState, type SmartSignal, type SolidSmartStateOptions } from './signals'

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
export { createSmartHydrated, createSmartSelector } from './signals'
export type { SmartSignal, SmartSignalControls } from './signals'

type WithKey<O> = O extends { storageKey: string } ? Omit<O, 'storageKey'> & { storageKey: string | Accessor<string> } : O

/** The lite options, with a storage key that may be an accessor. */
export type SolidLiteOptions<T> = WithKey<LiteOptions<T>>

/** `createSmartState` on the lite engine. */
export function createSmartState<T>(initialValue: T | (() => T), options?: SolidLiteOptions<T>): SmartSignal<T> {
  useLite()
  return createBoundState(initialValue, options as SolidSmartStateOptions<T> | undefined)
}
