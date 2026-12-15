import { getCurrentScope, isRef, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { RegistryKey, SmartStateRegistry } from '@smart-state/core'
import { peekSmartState, watchSmartState } from '@smart-state/core/internal'

type KeySource = string | Ref<string> | (() => string)

/**
 * A slice of a keyed smart state, as a read-only ref that changes only when
 * the selected value changes (per `isEqual`, `Object.is` by default). Works
 * before the state's own `useState` runs (the selector sees `undefined`
 * until then); the key may be a ref or a getter.
 */
export function useSmartSelector<K extends RegistryKey, S>(
  storageKey: K | Ref<K> | (() => K),
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): Readonly<Ref<S>>
export function useSmartSelector<T, S>(
  storageKey: KeySource,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): Readonly<Ref<S>>
export function useSmartSelector<T, S>(
  storageKey: KeySource,
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is
): Readonly<Ref<S>> {
  const keyOf = (): string => (typeof storageKey === 'function' ? storageKey() : isRef(storageKey) ? storageKey.value : storageKey)
  let key = keyOf()
  const slice = shallowRef(selector(peekSmartState(key) as T | undefined))
  const update = (): void => {
    const next = selector(peekSmartState(key) as T | undefined)
    if (!isEqual(slice.value, next)) slice.value = next
  }
  let stop = watchSmartState(key, update)
  if (typeof storageKey !== 'string') {
    watch(keyOf, (next) => {
      stop()
      key = next
      stop = watchSmartState(key, update)
      update()
    })
  }
  if (getCurrentScope()) onScopeDispose(() => stop())
  return slice
}
