import { useFull } from '@smart-state/core/internal'
import { useBoundState, type UseStateReactiveOptions, type UseStateReturn } from './binding'

export type {
  SetState,
  StorageKeySource,
  UseStateControls,
  UseStateOptions,
  UseStateReactiveOptions,
  UseStateReturn
} from './binding'

/**
 * A ref that remembers: persistent, shared by key with every other user in
 * this tab, synced across tabs, with TTL, versioned migrations, validation and
 * debounced writes. Assign the ref, or use the setter, which reaches the store
 * at once. The initial value may be a function, run once.
 */
export function useState<T>(initialValue: T | (() => T), options: UseStateReactiveOptions<T> = {}): UseStateReturn<T> {
  useFull()
  return useBoundState(initialValue, options)
}
