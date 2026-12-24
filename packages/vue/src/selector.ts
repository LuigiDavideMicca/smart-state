import { getCurrentInstance, getCurrentScope, isRef, onMounted, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { RegistryKey, SmartStateRegistry, StorageRef } from '@smart-state/core'
import { isHydrated, onClient, peekSmartState, watchSmartState } from '@smart-state/core/internal'

type KeySource = string | Ref<string> | (() => string)

/** What `read` gives for a key, read again when the key's state changes. */
const follows = <S>(source: KeySource, read: (key: string, mounting: boolean) => S, isEqual: (a: S, b: S) => boolean, from?: StorageRef): Readonly<Ref<S>> => {
  const keyOf = (): string => (typeof source === 'function' ? source() : isRef(source) ? source.value : source)
  let key = keyOf()
  // hydrating server HTML: what the server rendered, until mounted
  const instance = getCurrentInstance()
  let mounting = onClient() && instance !== null && instance.vnode.el !== null
  const slice = shallowRef(read(key, mounting))
  // a server has no key to watch, and nothing there would stop watching
  if (!onClient()) return slice
  const update = (): void => {
    const next = read(key, mounting)
    if (!isEqual(slice.value, next)) slice.value = next
  }
  let stop = watchSmartState(key, update, from)
  if (mounting) {
    onMounted(() => {
      mounting = false
      update()
    })
  }
  if (typeof source !== 'string') {
    watch(keyOf, (next) => {
      stop()
      key = next
      stop = watchSmartState(key, update, from)
      update()
    })
  }
  if (getCurrentScope()) onScopeDispose(() => stop())
  return slice
}

/**
 * A slice of a keyed smart state, as a read-only ref that changes only when
 * the selected value changes (per `isEqual`, `Object.is` by default). Works
 * before the state's own `useState` runs (the selector sees `undefined`
 * until then, on the server and while hydrating); the key may be a ref or a
 * getter. A selector that builds an object wants `shallowEqual`. `from` says
 * which storage is meant when a key is used in two.
 */
export function useSmartSelector<K extends RegistryKey, S>(
  storageKey: K | Ref<K> | (() => K),
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): Readonly<Ref<S>>
export function useSmartSelector<T, S>(
  storageKey: KeySource,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): Readonly<Ref<S>>
export function useSmartSelector<T, S>(
  storageKey: KeySource,
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is,
  from?: StorageRef
): Readonly<Ref<S>> {
  return follows(
    storageKey,
    (key, mounting) => selector(mounting ? undefined : (peekSmartState(key, from) as T | undefined)),
    isEqual,
    from
  )
}

/** Whether a keyed smart state has read its stored value: false on the server, while hydrating and until an async storage answers. */
export function useSmartHydrated(storageKey: KeySource, from?: StorageRef): Readonly<Ref<boolean>> {
  return follows(storageKey, (key, mounting) => !mounting && isHydrated(key, from), Object.is, from)
}
