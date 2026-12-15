import {
  ref,
  shallowRef,
  watch,
  toRaw,
  getCurrentScope,
  getCurrentInstance,
  onScopeDispose,
  onMounted,
  onBeforeMount,
  isRef,
  type ComputedRef,
  type Ref,
  type UnwrapRef
} from 'vue'
import {
  type AsyncStorageLike,
  type MaybePromise,
  type PersistOptions,
  type Serializer,
  type StandardSchemaV1
} from '@smart-state/core'
import { privateStore, smartStore, type BindingOptions, type SmartStore } from '@smart-state/core/internal'

export type {
  AsyncStorageLike,
  Serializer,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from '@smart-state/core'

type StorageType = 'local' | 'session'

export interface UseStateOptions<T> {
  /** Use a shallowRef instead of a deep ref. */
  shallow?: boolean
  /** Persist the value to web storage (requires `storageKey`). */
  persist?: boolean
  storageKey?: string
  /** `local` (default) or `session`. On `session`, cross-tab sync needs `syncTabs: 'broadcast'`. */
  storageType?: StorageType
  /** Custom storage, sync or async (cookies, IndexedDB, memory…); takes precedence over `storageType`. */
  storage?: AsyncStorageLike
  /** Watch nested mutations and persist them too. */
  deepWatch?: boolean
  /**
   * Keep the value in sync across browser tabs: `true` or `'storage'` via the
   * `storage` event, `'broadcast'` via a `BroadcastChannel` named
   * `vss:<storageKey>` (`vss:session:<storageKey>` on sessionStorage; falls
   * back to storage events where unavailable).
   * Instances sharing a key in the same tab always stay in sync.
   */
  syncTabs?: boolean | 'storage' | 'broadcast'
  /** Milliseconds a persisted value stays fresh; expired values fall back to the initial value. */
  ttl?: number
  /**
   * Debounce persisted writes by this many ms (great for text inputs). Same-tab
   * instances and `'broadcast'` sync stay instant; `storage`-event sync follows
   * the write. A pending write is flushed when the page is hidden or closed.
   */
  writeDebounce?: number
  /** Custom (de)serialization; defaults to JSON. */
  serializer?: Serializer<T>
  /** Validate untrusted data from storage or other tabs: return the value or throw. */
  parse?: (value: unknown) => T
  /** Standard Schema (Zod 4, Valibot, ArkType…) validating hydrated data. Wins over `parse`. */
  schema?: StandardSchemaV1<unknown, T>
  /** Schema version of the persisted value. Bump it when the shape changes. */
  version?: number
  /** Upgrade values persisted with an older version (may be async); return undefined to discard them. */
  migrate?: (value: unknown, fromVersion: number) => MaybePromise<T | undefined>
  /**
   * Merge stored plain objects over the initial one after parse/schema/migrate:
   * `true` for a shallow `{ ...defaults, ...stored }`, or a custom merge function.
   */
  mergeDefaults?: boolean | ((stored: T, defaults: T) => T)
  /** Persist only part of the value; read back over the initial value. */
  partialize?: (value: T) => Partial<T>
  /**
   * When the stored value is read: `'immediate'` during setup, `'mounted'`
   * after the component mounts, so a server-rendered page hydrates with the
   * initial value and switches to the stored one without a mismatch, or
   * `'auto'` (default): `'mounted'` in a component hydrating server HTML,
   * `'immediate'` everywhere else.
   */
  hydrate?: 'auto' | 'immediate' | 'mounted'
  /** Called instead of `console.warn` when reading, writing or syncing fails. */
  onError?: (error: unknown, context: 'read' | 'write' | 'sync') => void
}

/** A storage key: a string, or a ref, computed or getter to follow a changing key. */
export type StorageKeySource = string | Ref<string> | ComputedRef<string> | (() => string)

/**
 * The options `useState` takes: `UseStateOptions` with a `storageKey` that can
 * also be reactive. When it changes, a pending write is flushed to the old
 * key, and the state is read from the new one (or starts from the initial
 * value) and synced under it.
 */
export interface UseStateReactiveOptions<T> extends Omit<UseStateOptions<T>, 'storageKey'> {
  storageKey?: StorageKeySource
}

export type SetState<T> = (next: T | ((current: T) => T)) => void

export interface UseStateControls {
  /** Back to the initial value (persisted too, when persistence is on). */
  reset: () => void
  /** Remove the persisted entry and go back to the initial value. */
  clear: () => void
  /** Write a pending debounced value now; resolves once it has landed. */
  flush: () => Promise<void>
  /** Whether the stored value has been read (see `@smart-state/core`). */
  hydrated: () => boolean
  /** Called when a (re)hydration ends; returns the remover. */
  onHydrated: (listener: () => void) => () => void
  /** Read storage again; resolves once the value read is applied. */
  rehydrate: () => Promise<void>
}

export type UseStateReturn<T> = [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]

const isClient = typeof window !== 'undefined'

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]'

/**
 * A fresh copy of the defaults, so state never aliases the caller's object:
 * deep edits used to write into the defaults themselves, breaking `reset()`
 * and leaking between stores built from one constant. Only plain objects and
 * arrays are copied; class instances, functions and markRaw objects are kept
 * as they are, prototype and all (structuredClone turned a class instance
 * into a plain object and dropped markRaw).
 */
const cloneDefaults = <T>(value: T): T => {
  const raw = toRaw(value) as unknown
  if (Array.isArray(raw)) return raw.map(cloneDefaults) as T
  const proto = raw !== null && typeof raw === 'object' ? Object.getPrototypeOf(raw) : undefined
  if (
    (proto === Object.prototype || proto === null) &&
    !(raw as { __v_skip?: boolean }).__v_skip
  ) {
    const source = raw as Record<string, unknown>
    const copy: Record<string, unknown> = {}
    for (const key of Object.keys(source)) copy[key] = cloneDefaults(source[key])
    return copy as T
  }
  return raw as T
}

export function useState<T>(
  initialValue: T,
  options: UseStateReactiveOptions<T> = {}
): UseStateReturn<T> {
  const {
    shallow = false,
    persist = false,
    storageKey: keySource = '',
    storage: customStorage,
    deepWatch = false,
    hydrate = 'auto'
  } = options

  const reactiveKey = typeof keySource !== 'string'
  const resolveKey = (): string =>
    typeof keySource === 'function' ? keySource() : isRef(keySource) ? keySource.value : keySource
  let storageKey = resolveKey()

  const defaults = cloneDefaults(initialValue)
  const freshDefaults = (): T => cloneDefaults(defaults)

  const persisting = persist && (storageKey !== '' || reactiveKey) && (customStorage !== undefined || isClient)
  if (persist && storageKey === '' && !reactiveKey && isClient) {
    console.warn('[smart-state] `persist` is on but `storageKey` is empty — nothing will be stored')
  }

  /** The core store of a key: shared in the browser, the request's own on the server. */
  const open = (key: string): SmartStore<T> | undefined => {
    if (!persisting || !key) return undefined
    // the binding's own options stay here; the rest is the core's
    const { shallow: _s, deepWatch: _d, hydrate: _h, storageKey: _k, ...shared } = options
    const coreOptions = { ...shared, persist: true, storageKey: key, fresh: freshDefaults } as PersistOptions<T> &
      BindingOptions<T>
    // drop options left unset, so a later user of the key merges in only what it set
    for (const name of Object.keys(coreOptions) as Array<keyof typeof coreOptions>) {
      if (coreOptions[name] === undefined) delete coreOptions[name]
    }
    return isClient ? smartStore(freshDefaults, coreOptions) : privateStore(freshDefaults, coreOptions)
  }

  let store = open(storageKey)
  const instance = getCurrentInstance()
  // a component hydrating server HTML already has its element at setup
  const hydrating = isClient && instance !== null && instance.vnode.el !== null
  const deferRead =
    store !== undefined && instance !== null && (hydrate === 'mounted' || (hydrate === 'auto' && hydrating))
  const state = (shallow ? shallowRef : ref)(deferRead || !store ? freshDefaults() : store.get()) as Ref<UnwrapRef<T>>

  // A value that came from the store must not go back into it. Without
  // deepWatch the watcher only fires on a new value, recognised by identity;
  // a deep watcher also fires for nested edits of that same object, so the
  // quiet value is compared by its JSON as well.
  // nothing pending: undefined is a value a state may hold
  const NONE = {}
  let quietRaw: unknown = NONE
  let quietJson: string | undefined
  const json = (value: unknown): string | undefined => {
    try {
      return JSON.stringify(value)
    } catch {
      return undefined
    }
  }
  const assignQuietly = (next: unknown): void => {
    if (toRaw(state.value) === toRaw(next)) return
    quietRaw = toRaw(next)
    quietJson = deepWatch ? json(quietRaw) : undefined
    state.value = next as UnwrapRef<T>
  }

  // with hydrate: 'mounted', nothing is persisted before the stored value has
  // been read - a write from setup would have replaced it - except a write
  // made after setup, such as a child's onMounted, which is newer than storage
  let mounted = !deferRead
  let touchedAfterSetup = false

  let unsubscribe: (() => void) | undefined
  const follow = (): void => {
    unsubscribe = store?.subscribe(() => assignQuietly(store!.get()))
  }

  if (store) {
    watch(
      state,
      (val) => {
        const raw = toRaw(val)
        if (raw === quietRaw) {
          quietRaw = NONE
          if (!deepWatch || json(raw) === quietJson) return
        }
        if (!mounted && !touchedAfterSetup) return
        if (!store) return
        if (raw === store.get()) store.touch()
        else store.set(raw as T)
      },
      { deep: deepWatch }
    )
    if (!deferRead) follow()
    else {
      let setupDone = false
      // synchronous only until mount, then stopped: a deep sync watcher left
      // running walked the whole state on every single mutation
      const stopTracking = watch(
        state,
        () => {
          if (setupDone) touchedAfterSetup = true
        },
        { flush: 'sync', deep: deepWatch }
      )
      onBeforeMount(() => {
        setupDone = true
      })
      onMounted(() => {
        stopTracking()
        mounted = true
        if (!store) return
        const setupWrote = json(toRaw(state.value)) !== json(defaults)
        if (touchedAfterSetup) {
          store.set(toRaw(state.value) as T)
          follow()
          return
        }
        if (setupWrote && json(store.get()) !== json(defaults)) {
          console.warn(`[smart-state] "${storageKey}": set during setup with hydrate 'mounted' - the stored value replaces it; set it in onMounted`)
        }
        follow()
        assignQuietly(store.get())
      })
    }

    // the last change of the state goes in before the key is let go
    const leave = (): void => {
      if (store && (mounted || touchedAfterSetup)) {
        // a new value, or with deepWatch an in-place edit, the stopped
        // watcher never got to (the store writes only what differs)
        if (toRaw(state.value) !== store.get()) store.set(toRaw(state.value) as T)
        else if (deepWatch) store.touch(true)
      }
      unsubscribe?.()
      unsubscribe = undefined
    }
    if (getCurrentScope()) onScopeDispose(leave)

    if (reactiveKey) {
      // sync: a change made before the key switch belongs to the old key
      watch(
        resolveKey,
        (next) => {
          if (next === storageKey) return
          leave()
          storageKey = next
          store = open(next)
          if (!store) return
          if (mounted) {
            follow()
            assignQuietly(store.get())
          }
        },
        { flush: 'sync' }
      )
    }
  }

  const setState: SetState<T> = (next) => {
    const current = toRaw(state.value) as T
    let resolved = typeof next === 'function' ? (next as (current: T) => T)(current) : next
    // an updater that mutated and returned the raw object changed it behind
    // the proxy: same identity, so nothing re-rendered and nothing persisted
    if (typeof next === 'function' && resolved === current) {
      if (Array.isArray(resolved)) resolved = [...resolved] as T
      else if (isPlainObject(resolved)) resolved = { ...resolved } as T
    }
    state.value = resolved as UnwrapRef<T>
  }

  const controls: UseStateControls = {
    reset: () => {
      if (store) store.controls.reset()
      else state.value = freshDefaults() as UnwrapRef<T>
    },
    clear: () => {
      if (store) store.controls.clear()
      else state.value = freshDefaults() as UnwrapRef<T>
    },
    flush: () => (store ? store.controls.flush() : Promise.resolve()),
    // without persistence there is nothing to read: hydrated from the start
    hydrated: () => (store ? store.controls.hydrated() : true),
    onHydrated: (listener) => {
      if (store) return store.controls.onHydrated(listener)
      queueMicrotask(listener)
      return () => {}
    },
    rehydrate: () => (store ? store.controls.rehydrate() : Promise.resolve())
  }

  return [state, setState, controls]
}
