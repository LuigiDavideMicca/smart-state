// The hooks, over the keyed stores of @smart-state/core.
import { useCallback, useRef, useSyncExternalStore } from 'react'
import type {
  RegistryKey,
  SetSmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  StorageRef
} from '@smart-state/core'
import {
  isHydrated,
  localStore,
  peekSmartState,
  smartStore,
  watchSmartState,
  type SmartStore
} from '@smart-state/core/internal'

export type SmartStateReturn<T> = [T, SetSmartState<T>, SmartStateControls]

/** The hook, on whichever engine its entry installed. */
export function useBoundState<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T> = {}
): SmartStateReturn<T> {
  const local = useRef<SmartStore<T>>(undefined)
  const attached = useRef<SmartStore<T>>(undefined)
  // peek: a store first met in a render is registered by its subscription,
  // so a render that never commits (Suspense, a dropped transition) leaves none
  const keyed = smartStore(initialValue, options, attached.current, true)
  let store: SmartStore<T>
  if (keyed) {
    store = attached.current = keyed
    local.current = undefined
  } else {
    if (!local.current) {
      local.current = localStore(initialValue, options.persist === true)
      // persistence was just turned off: the value on screen stays
      if (attached.current) local.current.set(() => attached.current!.get())
    }
    store = local.current
  }

  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe(onStoreChange),
    // A new syncTabs mode resubscribes, so the channel opens or closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, options.persist === true ? options.syncTabs : undefined]
  )

  const value = useSyncExternalStore(subscribe, store.get, () => store.initial)

  return [value, store.set, store.controls]
}

/**
 * Subscribe to a slice of a keyed smart state: the component re-renders only
 * when the selected value changes (per `isEqual`, `Object.is` by default).
 * Works before the owning `useSmartState` mounts (the selector sees `undefined`
 * until then). Inline selectors are fine: the latest one is always used. A
 * selector that builds an object wants `shallowEqual`. `from` says which
 * storage is meant when a key is used in two.
 */
export function useSmartSelector<K extends RegistryKey, S>(
  storageKey: K,
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): S
export function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): S
export function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is,
  from?: StorageRef
): S {
  const cache = useRef<{ value: S }>(undefined)

  const subscribe = useCallback(
    (onStoreChange: () => void) => watchSmartState(storageKey, onStoreChange, from),
    // `from` is usually written inline: its parts decide
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storageKey, from?.storage, from?.storageType]
  )

  const select = (value: unknown): S => {
    const selected = selector(value as T | undefined)
    if (!cache.current || !isEqual(cache.current.value, selected)) cache.current = { value: selected }
    return cache.current.value
  }

  return useSyncExternalStore(
    subscribe,
    () => select(peekSmartState(storageKey, from)),
    // On the server and while hydrating a selector sees undefined: a
    // module-level registry of initial values, cleared in a microtask, leaked
    // one request's value into the next render of the same tick and diverged
    // from the client inside a Suspense boundary that resumed later. It
    // updates right after hydration.
    () => select(undefined)
  )
}

/**
 * Whether a keyed smart state has read its stored value: false on the
 * server, while hydrating and until an async storage answers, then true.
 * Use it to hold back UI that must not show the initial value.
 */
export function useSmartHydrated(storageKey: RegistryKey | (string & {}), from?: StorageRef): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => watchSmartState(storageKey, onStoreChange, from),
    // `from` is usually written inline: its parts decide
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storageKey, from?.storage, from?.storageType]
  )
  return useSyncExternalStore(subscribe, () => isHydrated(storageKey, from), () => false)
}
