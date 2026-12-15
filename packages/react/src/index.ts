// @smart-state/react: the React binding of the smart-state family. The engine
// (keyed stores, persistence, sync, TTL…) lives in @smart-state/core; this is
// the hook over it. Built with a 'use client' banner.
import { useCallback, useRef, useSyncExternalStore } from 'react'
import {
  type RegistryKey,
  type SmartStateOptions,
  type SmartStateControls,
  type SmartStateRegistry,
  type SetSmartState
} from '@smart-state/core'
import {
  isHydrated,
  localStore,
  peekSmartState,
  smartStore,
  watchSmartState,
  type SmartStore
} from '@smart-state/core/internal'

export {
  clearSmartState,
  cookieStorage,
  getSmartState,
  readSmartCookie,
  resetSmartState,
  setSmartState,
  subscribeSmartState
} from '@smart-state/core'
export type {
  AsyncStorageLike,
  CookieStorageOptions,
  DecodeOptions,
  EphemeralOptions,
  PersistOptions,
  Serializer,
  SetSmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from '@smart-state/core'

export type SmartStateReturn<T> = [T, SetSmartState<T>, SmartStateControls]

/**
 * React's useState, grown up: persistent, shared across components and tabs,
 * with TTL, versioned migrations, runtime validation, debounced writes and
 * custom serializers. SSR-safe (Next.js included): the server renders the
 * initial value of each render, never shared between requests; hydration
 * renders the initial value too and switches to the stored one right after.
 * Client-only renders read storage synchronously, with no flash.
 */
export function useSmartState<T>(
  initialValue: T | (() => T),
  options: SmartStateOptions<T> = {}
): SmartStateReturn<T> {
  const local = useRef<SmartStore<T>>(undefined)
  const attached = useRef<SmartStore<T>>(undefined)
  // peek: a store first met in a render is registered by its subscription,
  // so a render that never commits (Suspense, a dropped transition) leaves none
  const keyed = smartStore(initialValue, options, attached.current, true)
  let store: SmartStore<T>
  if (keyed) store = attached.current = keyed
  else store = local.current ??= localStore(initialValue)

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
 * until then). Inline selectors are fine: the latest one is always used.
 */
export function useSmartSelector<K extends RegistryKey, S>(
  storageKey: K,
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
export function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
export function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is
): S {
  const cache = useRef<{ value: S }>(undefined)

  const subscribe = useCallback(
    (onStoreChange: () => void) => watchSmartState(storageKey, onStoreChange),
    [storageKey]
  )

  const select = (value: unknown): S => {
    const selected = selector(value as T | undefined)
    if (!cache.current || !isEqual(cache.current.value, selected)) cache.current = { value: selected }
    return cache.current.value
  }

  return useSyncExternalStore(
    subscribe,
    () => select(peekSmartState(storageKey)),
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
export function useSmartHydrated(storageKey: RegistryKey | (string & {})): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => watchSmartState(storageKey, onStoreChange),
    [storageKey]
  )
  return useSyncExternalStore(subscribe, () => isHydrated(storageKey), () => false)
}
