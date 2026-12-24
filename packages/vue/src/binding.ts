// The composable, over the keyed stores of @smart-state/core.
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
import type { PersistOptions, SetSmartState, SmartStateControls } from '@smart-state/core'
import { isPlainObject, isPromise, localStore, onClient, privateStore, smartStore, type BindingOptions, type SmartStore } from '@smart-state/core/internal'

/** Every option of `@smart-state/core`, and Vue's own. */
export interface UseStateOptions<T> extends Omit<Partial<PersistOptions<T>>, 'persist'> {
  /** Persist the value to web storage (requires `storageKey`). */
  persist?: boolean
  /** Use a shallowRef instead of a deep ref. */
  shallow?: boolean
  /** Watch nested mutations and persist them too. */
  deepWatch?: boolean
  /**
   * When the stored value is read: `'immediate'` during setup, `'mounted'`
   * after the component mounts, so a server-rendered page hydrates with the
   * initial value and switches to the stored one without a mismatch, or
   * `'auto'` (default): `'mounted'` in a component hydrating server HTML,
   * `'immediate'` everywhere else.
   */
  hydrate?: 'auto' | 'immediate' | 'mounted'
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

export type SetState<T> = SetSmartState<T>

/** The core's controls; `hydrated()` and `persistent()` are reactive in templates, computeds and watchers. */
export type UseStateControls = SmartStateControls

export type UseStateReturn<T> = [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]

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
  if (isPlainObject(raw) && !raw.__v_skip) {
    return Object.fromEntries(Object.entries(raw).map(([key, field]) => [key, cloneDefaults(field)])) as T
  }
  return raw as T
}

/** The core's options in `options`: the binding's own stay here, unset ones are dropped, so a later user of the key merges in only what it set. */
export const coreOptions = <T>(options: UseStateReactiveOptions<T>, storageKey: string): PersistOptions<T> => {
  const { shallow: _s, deepWatch: _d, hydrate: _h, ...shared } = options
  const set = Object.entries(shared).filter(([, option]) => option !== undefined)
  return { ...Object.fromEntries(set), persist: true, storageKey } as unknown as PersistOptions<T>
}

/** The composable, on whichever engine its entry installed. */
export function useBoundState<T>(
  initialValue: T | (() => T),
  options: UseStateReactiveOptions<T> = {}
): UseStateReturn<T> {
  const { shallow = false, persist = false, storageKey: keySource = '', storage: customStorage, deepWatch = false, hydrate = 'auto' } = options

  const isClient = onClient()
  const reactiveKey = typeof keySource !== 'string'
  const resolveKey = (): string =>
    typeof keySource === 'function' ? keySource() : isRef(keySource) ? keySource.value : keySource
  let storageKey = resolveKey()

  const defaults = cloneDefaults(typeof initialValue === 'function' ? (initialValue as () => T)() : initialValue)
  const freshDefaults = (): T => cloneDefaults(defaults)

  const persisting = persist && (storageKey !== '' || reactiveKey) && (customStorage !== undefined || isClient)
  if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    if (persist && storageKey === '' && !reactiveKey && isClient) {
      console.warn('[smart-state] persist without a storageKey: nothing is stored')
    }
  }

  /** The core store of a key: shared in the browser, the request's own on the server; in memory without a key. */
  const open = (key: string): SmartStore<T> => {
    if (!persisting || !key) return localStore(freshDefaults, persisting ? false : persist && !isClient, { fresh: freshDefaults })
    const shared: PersistOptions<T> & BindingOptions<T> = { ...coreOptions(options, key), fresh: freshDefaults }
    return isClient ? smartStore(freshDefaults, shared)! : privateStore(freshDefaults, shared)
  }

  let store = open(storageKey)
  const instance = getCurrentInstance()
  // a component hydrating server HTML already has its element at setup
  const hydrating = isClient && instance !== null && instance.vnode.el !== null
  const deferRead =
    persisting && storageKey !== '' && instance !== null && (hydrate === 'mounted' || (hydrate === 'auto' && hydrating))
  const state = (shallow ? shallowRef : ref)(deferRead ? freshDefaults() : store.get()) as Ref<UnwrapRef<T>>
  /** Read by `hydrated()` and `persistent()`, bumped when the store has news. */
  const status = shallowRef(0)
  const local = (): T => toRaw(state.value) as T
  /** The value the store and the ref last agreed on. */
  let seen = local()

  // A value that came from the store must not go back into it. Without
  // deepWatch the watcher only fires on a new value, recognised by identity;
  // a deep watcher also fires for nested edits of that same object, told by
  // what they serialize to.
  // nothing pending: undefined is a value a state may hold
  const NONE = {}
  let quietRaw: unknown = NONE
  let known: unknown
  const textOf = (value: unknown): unknown => {
    try {
      const text: unknown = options.serializer?.write(value as T)
      // an async one: the JSON tells as well, and a failure is the store's to report
      if (isPromise(text)) text.then(undefined, () => undefined)
      return typeof text === 'string' ? text : JSON.stringify(value)
    } catch {
      return undefined
    }
  }
  /** What storage holds is the value's own text: no need to serialize it again. */
  const { serializer: _s, onError: _e, syncTabs: _t, storageType: _w, ...others } = coreOptions(options, '')
  const plain = !options.serializer && Object.keys(others).length === 2
  const remember = (): void => {
    if (deepWatch) known = (plain ? store.raw() : undefined) ?? textOf(local())
  }
  const assignQuietly = (next: unknown): void => {
    seen = toRaw(next) as T
    if (local() === toRaw(next)) return
    quietRaw = toRaw(next)
    state.value = next as UnwrapRef<T>
    remember()
  }
  remember()

  // before the mount of a deferred read, nothing is persisted: a write from
  // setup would have replaced the stored value - except one made after setup,
  // such as a child's onMounted, which is newer than storage
  let mounted = !deferRead
  let setupDone = !deferRead
  let touchedAfterSetup = false

  let unsubscribe: (() => void) | undefined
  // subscribed from the start, deferred or not: a state whose component never
  // mounts must be let go of too
  const follow = (): void => {
    unsubscribe = store.subscribe(() => {
      status.value++
      if (mounted) assignQuietly(store.get())
    })
  }
  if (isClient) follow()

  /** What was assigned or edited here and no watcher has seen yet goes into the store. */
  const push = (): void => {
    if (!mounted && !touchedAfterSetup) return
    // a new value, or with deepWatch an in-place edit (the store writes only
    // what differs)
    const current = store.get()
    if (local() !== current) {
      // not changed here: the store moved on (it expired), and a set would undo that
      if (local() !== seen || !mounted) store.set(() => local())
    } else if (deepWatch && textOf(local()) !== known) store.touch()
  }

  watch(
    state,
    (val) => {
      const raw = toRaw(val)
      const quiet = raw === quietRaw && raw === store.get()
      // every run settles it: one kept for later would swallow a real change
      quietRaw = NONE
      if (quiet) {
        if (!deepWatch || textOf(raw) === known) return
      }
      if (!mounted && !touchedAfterSetup) return
      if (raw === store.get()) store.touch()
      else store.set(() => raw as T)
      seen = raw as T
      // the store has it: only flush and disposal ask again, and it writes what differs
      known = NONE
    },
    { deep: deepWatch }
  )

  /** End a deferred read: the stored value takes over. */
  const arrive = (): void => {
    if (mounted) return
    mounted = true
    stopTracking?.()
    if (touchedAfterSetup) {
      store.set(() => local())
      seen = local()
    } else {
      if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
        const initially = textOf(defaults)
        if (textOf(local()) !== initially && textOf(store.get()) !== initially) {
          console.warn(`[smart-state] "${storageKey}": set during setup with hydrate 'mounted' - the stored value replaces it; set it in onMounted`)
        }
      }
      assignQuietly(store.get())
    }
    status.value++
  }
  let stopTracking: (() => void) | undefined
  if (deferRead) {
    // synchronous only until mount, then stopped: a deep sync watcher left
    // running walked the whole state on every single mutation
    stopTracking = watch(
      state,
      () => {
        if (setupDone) touchedAfterSetup = true
      },
      { flush: 'sync', deep: deepWatch }
    )
    onBeforeMount(() => {
      setupDone = true
    })
    onMounted(arrive)
  }

  // the last change of the state goes in before the key is let go
  const leave = (): void => {
    if (unsubscribe) push()
    unsubscribe?.()
    unsubscribe = undefined
  }
  if (getCurrentScope()) onScopeDispose(leave)

  if (persisting && reactiveKey) {
    // sync: a change made before the key switch belongs to the old key
    watch(
      resolveKey,
      (next) => {
        if (next === storageKey) return
        leave()
        storageKey = next
        store = open(next)
        if (!isClient) return
        follow()
        if (mounted) assignQuietly(store.get())
        status.value++
      },
      { flush: 'sync' }
    )
  }

  const setState: SetState<T> = (next) => {
    // setup is over, so is hydration for whoever calls this (a child's onMounted)
    if (setupDone) arrive()
    const resolve = (current: T): T => {
      if (typeof next !== 'function') return toRaw(next) as T
      const resolved = toRaw((next as (current: T) => T)(current)) as T
      // an updater that mutated and returned the raw object changed it behind
      // the proxy: same identity, so nothing re-rendered and nothing persisted
      if (resolved !== current) return resolved
      if (Array.isArray(resolved)) return [...resolved] as T
      return isPlainObject(resolved) ? { ...resolved } : resolved
    }
    if (!mounted) {
      state.value = resolve(local()) as UnwrapRef<T>
      return
    }
    push()
    // an updater stays one: before an async storage has answered, the core
    // runs it again on the stored value
    store.set(typeof next === 'function' ? resolve : () => resolve(local()))
    assignQuietly(store.get())
  }

  const controls: UseStateControls = {
    reset: () => (arrive(), store.controls.reset(), assignQuietly(store.get())),
    clear: () => (arrive(), store.controls.clear(), assignQuietly(store.get())),
    flush: () => (push(), store.controls.flush()),
    hydrated: () => {
      void status.value
      return mounted && store.controls.hydrated()
    },
    onHydrated: (listener) => {
      if (persisting || (persist && !isClient)) return store.controls.onHydrated(listener)
      // without persistence there is nothing to read: hydrated from the start
      queueMicrotask(listener)
      return () => {}
    },
    whenHydrated: () => store.controls.whenHydrated(),
    persistent: () => {
      void status.value
      return store.controls.persistent()
    },
    rehydrate: () => store.controls.rehydrate()
  }

  return [state, setState, controls]
}
