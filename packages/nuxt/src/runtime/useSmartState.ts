import { tryUseNuxtApp, useNuxtApp, useState as useNuxtState } from '#app'
import {
  computed,
  customRef,
  effectScope,
  getCurrentInstance,
  isRef,
  onMounted,
  onUnmounted,
  ref,
  toRaw,
  watch,
  type Ref
} from 'vue'
import { json, type PersistOptions } from '@smart-state/core'
import {
  useState,
  type StorageKeySource,
  type SetState,
  type AsyncStorageLike,
  type StorageLike,
  type UseStateControls,
  type UseStateOptions,
  type UseStateReturn
} from '@smart-state/vue'
import {
  encodeEnvelope,
  envelopeOf,
  isPromise,
  smartStore,
  storedKey,
  useFull
} from '@smart-state/core/internal'
import { configOf, isServer, isServerReadable, type SmartStateDefaults } from './shared'

export {
  clearSmartState,
  clearSmartStates,
  configureSmartState,
  cookieStorage,
  declareSmartState,
  fallbackStorage,
  getSmartState,
  loadSmartState,
  memoryStorage,
  omit,
  pauseSmartStates,
  pick,
  resetSmartState,
  resumeSmartStates,
  setSmartState,
  shallowEqual,
  smartStateKeys,
  subscribeSmartState,
  useSmartHydrated,
  useSmartSelector
} from '@smart-state/vue'
export type {
  CookieStorageOptions,
  Serializer,
  SetState,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike,
  UseStateControls,
  UseStateOptions,
  UseStateReturn
} from '@smart-state/vue'

export type { SmartStateConfig, SmartStateDefaults } from './shared'

export type UseSmartStateOptions<T> = UseStateOptions<T> & {
  /**
   * Transfer the server-rendered value to the client through the Nuxt
   * payload (like Nuxt's own useState). Defaults to the storageKey.
   * Set to false to opt out. Requires a JSON-serializable value.
   */
  payloadKey?: string | false
}

/**
 * The options `useSmartState` takes: the storage key may be a ref or a getter.
 * A state that follows its key is read from storage only: it is not shared
 * through the payload, so a localStorage one appears after hydration.
 */
export type UseSmartStateReactiveOptions<T> = Omit<UseSmartStateOptions<T>, 'storageKey'> & {
  storageKey?: StorageKeySource
}

type Resolvable<T> = T | ((current: T) => T)

const resolve = <T>(next: Resolvable<T>, current: T): T =>
  typeof next === 'function' ? (next as (current: T) => T)(current) : next

const clone = <T>(value: T): T => {
  if (value === null || typeof value !== 'object') return value
  try {
    return structuredClone(toRaw(value))
  } catch {
    return value
  }
}

const sameJson = (a: unknown, b: unknown): boolean => {
  try {
    return JSON.stringify(toRaw(a)) === JSON.stringify(toRaw(b))
  } catch {
    return false
  }
}

/** The serialized value inside a stored entry, or undefined when it expired or has another version. */
const unwrapEnvelope = (raw: string, version = 0): string | undefined => {
  const entry = envelopeOf(raw)
  if (entry && Date.now() > (entry.expires ?? Infinity)) return undefined
  return (entry?.v ?? 0) === version ? (entry?.value ?? raw) : undefined
}

const resolveStorage = <T>(options: UseStateOptions<T>): AsyncStorageLike | undefined => {
  const { persist, storageKey, storage, storageType = 'local' } = options
  if (!persist || !storageKey) return undefined
  if (storage || isServer) return storage
  try {
    return storageType === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return undefined
  }
}

/** The string @smart-state/vue persists for a value: plain, or an envelope with a ttl/version. */
const encodeFor = <T>(value: T, options: UseStateOptions<T>): string => {
  const { partialize, serializer = json } = options
  const written = serializer.write(partialize ? (partialize(value) as T) : value)
  if (isPromise(written)) throw new Error('an async serializer cannot write a cookie during server rendering')
  const { ttl, version } = options
  return encodeEnvelope(written, ttl === undefined ? undefined : Date.now() + ttl, version)
}

/**
 * Payload values crossed the server→client wire, so they get the same
 * validation as values hydrated from storage: schema wins over parse,
 * failures mean "no payload". version/migrate/mergeDefaults don't apply —
 * the payload was produced by this very deploy.
 */
const validatePayload = <T>(value: T, options: UseStateOptions<T>): T | undefined => {
  const { schema, parse, storageKey = '', onError } = options
  try {
    if (schema) {
      const result = schema['~standard'].validate(value)
      if (result instanceof Promise) {
        console.error(
          `[smart-state] async schema validation is not supported for key "${storageKey}"`
        )
        return undefined
      }
      if (result.issues) {
        // reported like @smart-state/vue reports a stored value its schema rejects
        const issues = result.issues.map((issue) => issue.message).join('; ')
        throw new Error(`schema validation failed for key "${storageKey}": ${issues}`)
      }
      return result.value
    }
    return parse ? parse(value) : value
  } catch (error) {
    if (onError) onError(error, 'read')
    else console.warn(`[smart-state] read failed for key "${storageKey}"`, error)
    return undefined
  }
}

const payloadKeyOf = (key: string) => `smart-state:${key}`
const unsetKeyOf = (key: string) => `smart-state:${key}:unset`

/**
 * Server: storage is read once, the value travels in the payload, and every
 * set — setState, `.value =`, reset(), clear() — is written to the storage
 * explicitly (a cookie storage answers with Set-Cookie). Watchers do not run
 * during SSR, and cross-tab sync and debouncing have no meaning per request.
 */
function useServerState<T>(
  initialValue: T,
  options: UseStateOptions<T>,
  key: string | undefined
): UseStateReturn<T> {
  const serverOptions: UseStateOptions<T> = {
    ...options,
    syncTabs: false,
    writeDebounce: undefined,
    hydrate: 'immediate'
  }
  // set only once a value was set to undefined, so other keys add nothing to the payload
  const unset = key ? useNuxtState<boolean | undefined>(unsetKeyOf(key)) : undefined
  // storage is read once per key per request: later calls reuse the shared
  // value, including an undefined set on purpose (Nuxt re-runs init on undefined)
  const readStored = () => useState(initialValue, serverOptions)[0].value as T
  const target = (
    key
      ? useNuxtState<T>(payloadKeyOf(key), () => (unset?.value ? undefined : readStored()) as T)
      : ref(readStored())
  ) as Ref<T>
  const storage = resolveStorage(options)
  const storageKey = options.storageKey ?? ''
  const name = storedKey(storageKey)

  const writeFailed = (error: unknown) => {
    if (options.onError) options.onError(error, 'write')
    else console.warn(`[smart-state] write failed for key "${storageKey}"`, error)
  }
  // like @smart-state/vue on the client, a write that changes nothing is
  // skipped (no Set-Cookie); with a ttl it still goes out, to renew it
  const remove = () => {
    if (!storage) return
    try {
      if (storage.getItem(name) !== null) storage.removeItem(name)
    } catch (error) {
      writeFailed(error)
    }
  }
  const persist = (value: T) => {
    if (!storage) return
    if (value === undefined) return remove()
    try {
      const raw = encodeFor(toRaw(value) as T, options)
      if (options.ttl === undefined && storage.getItem(name) === raw) return
      storage.setItem(name, raw)
    } catch (error) {
      writeFailed(error)
    }
  }

  const state = computed<T>({
    get: () => target.value,
    set: (value) => {
      target.value = value
      if (unset && (value === undefined || unset.value)) unset.value = value === undefined
      persist(value)
    }
  })
  const setState: SetState<T> = (next) => {
    state.value = resolve(next, toRaw(target.value) as T)
  }
  const controls: UseStateControls = {
    reset: () => {
      state.value = clone(initialValue)
    },
    clear: () => {
      target.value = clone(initialValue)
      if (unset?.value) unset.value = false
      remove()
    },
    flush: () => Promise.resolve(),
    hydrated: () => false,
    onHydrated: () => () => {},
    whenHydrated: () => new Promise(() => {}),
    persistent: () => false,
    pause: () => {},
    resume: () => {},
    rehydrate: () => Promise.resolve()
  }
  return [state as unknown as UseStateReturn<T>[0], setState, controls]
}

type NuxtApp = ReturnType<typeof useNuxtApp>

const afterHydration = (nuxtApp: NuxtApp, callback: () => void) => {
  if (getCurrentInstance()) onMounted(callback)
  else if (nuxtApp.hooks) nuxtApp.hooks.hookOnce('app:suspense:resolve', callback)
  else callback()
}

/** The options the core merges into the shared store: the set ones, without the binding's own. */
const coreOptions = <T>({ shallow, deepWatch, hydrate, ...options }: UseStateOptions<T>): PersistOptions<T> =>
  Object.fromEntries(Object.entries(options).filter(([, option]) => option !== undefined)) as unknown as PersistOptions<T>

/**
 * Client: @smart-state/vue owns the state, with the real initial value (reset,
 * clear, expiry and removals elsewhere go back to it). The payload seeds it
 * when storage holds nothing usable. While the page hydrates, a storage the
 * server could not read is applied only after mount, so the first client
 * render matches the server's HTML.
 */
function useClientState<T>(
  initialValue: T,
  options: UseStateOptions<T>,
  key: string | undefined,
  nuxtApp: NuxtApp
): UseStateReturn<T> {
  const storage = resolveStorage(options)
  const name = storedKey(options.storageKey ?? '')
  const prerendered = Boolean((nuxtApp.payload as { prerenderedAt?: unknown } | undefined)?.prerenderedAt)
  const payload = key ? useNuxtState<T | undefined>(payloadKeyOf(key)) : undefined
  // the server set undefined on purpose: render that, not the initial value
  const serverUnset = key !== undefined && useNuxtState<boolean | undefined>(unsetKeyOf(key)).value === true
  // A cookie the server should have read, and another value in the page: it
  // came from a cache (an swr or isr route renders without cookies)
  const cached = (): boolean => {
    if (!payload || payload.value === undefined || !options.persist) return false
    const own = smartStore(() => clone(initialValue), coreOptions(options), undefined, true)
    return own !== undefined && !sameJson(own.get(), payload.value)
  }
  // hydrate: 'mounted' asked for explicitly takes the same path: seeding the
  // payload value into the state during setup would only be overwritten at
  // mount, with @smart-state/vue warning about a set during setup
  const defer =
    storage !== undefined &&
    ((nuxtApp.isHydrating === true &&
      options.hydrate === undefined &&
      (prerendered || !isServerReadable(storage as StorageLike) || cached())) ||
      (options.hydrate === 'mounted' && getCurrentInstance() !== null))

  const result = useState(initialValue, defer ? { ...options, hydrate: 'mounted' } : options)
  if (!payload) return result
  const [state, set, controls] = result

  const fromServer =
    payload.value === undefined ? undefined : validatePayload(payload.value as T, options)
  const seeded = serverUnset || (fromServer !== undefined && !sameJson(fromServer, initialValue))
  watch(state, (value) => (payload.value = value as T), { flush: 'sync' })

  // what storage holds, as far as it is usable: the state left the initial
  // value, or the entry is literally the initial value someone stored
  const hasValue = (raw: string | null): boolean => {
    if (raw === null) return false
    if (!sameJson(state.value, initialValue)) return true
    try {
      const { partialize, serializer = json } = options
      const initial = clone(initialValue)
      return unwrapEnvelope(raw, options.version) === serializer.write(partialize ? (partialize(initial) as T) : initial)
    } catch {
      return false
    }
  }
  const takeServerValue = (): void => set(() => (serverUnset ? undefined : clone(fromServer)) as T)

  /** Take the server's value unless storage has one; a promise while an async storage is asked. */
  const seed = (): void | Promise<void> => {
    if (!seeded) return
    let raw: string | null | Promise<string | null> = null
    try {
      raw = storage?.getItem(name) ?? null
    } catch {
      // blocked: nothing there
    }
    if (!isPromise(raw)) return void (hasValue(raw as string | null) || takeServerValue())
    // set meanwhile by the app: that wins
    let touched = false
    const stop = watch(state, () => (touched = true), { flush: 'sync' })
    return Promise.all([raw, controls.whenHydrated()])
      .then(([stored]) => {
        if (!touched && !hasValue(stored)) takeServerValue()
      })
      .catch(() => undefined)
      .finally(stop)
  }

  if (!defer) {
    void seed()
    return result
  }

  // hydrating: show what the server rendered until storage is applied
  let showServer = true
  const server = (serverUnset ? undefined : seeded ? fromServer : clone(initialValue)) as T
  let triggerView = () => {}
  const view = customRef<T>((track, trigger) => {
    triggerView = trigger
    return {
      get: () => {
        track()
        return showServer ? server : (state.value as T)
      },
      set: (value) => {
        showServer = false
        state.value = value as typeof state.value
        trigger()
      }
    }
  })
  const leaveServerView = () => {
    if (!showServer) return
    showServer = false
    triggerView()
  }
  afterHydration(nuxtApp, () => {
    if (!showServer) return
    const asked = seed()
    // an async storage: what the server rendered stays until it has answered
    if (asked) void asked.then(leaveServerView)
    else leaveServerView()
  })

  const setState: SetState<T> = (next) => {
    if (!showServer) return set(next)
    const resolved = resolve(next, clone(server))
    leaveServerView()
    set(() => resolved)
  }
  return [
    view as unknown as UseStateReturn<T>[0],
    setState,
    {
      ...controls,
      reset: () => {
        leaveServerView()
        controls.reset()
      },
      clear: () => {
        leaveServerView()
        controls.clear()
      }
    }
  ]
}

// one client instance per key per app, shared by every consumer like Nuxt's useState
interface SharedEntry {
  result: UseStateReturn<unknown>
  scope: ReturnType<typeof effectScope>
  users: number
  pinned: boolean
}
const shared = new WeakMap<object, Map<string, SharedEntry>>()

/** The module's defaults under the call's options; `persist` only for calls with a storageKey. */
const withDefaults = <T>(
  options: UseSmartStateOptions<T>,
  defaults: SmartStateDefaults | undefined
): UseSmartStateOptions<T> => {
  if (!defaults) return options
  const { persist, ...rest } = defaults
  return {
    ...rest,
    ...(persist !== undefined && options.storageKey && { persist }),
    ...options
  } as UseSmartStateOptions<T>
}

/** A state whose key is a ref or a getter: each use its own, over the shared store of the key. */
const useFollowingState = <T>(initialValue: T, options: UseSmartStateReactiveOptions<T>, keyOf: () => string): UseStateReturn<T> => {
  const { payloadKey: _p, storageKey: _k, ...rest } = options
  if (isServer) return useServerState(initialValue, { ...rest, storageKey: keyOf() }, undefined)
  const wait = useNuxtApp().isHydrating === true && !isServerReadable(rest.storage as StorageLike) && rest.hydrate === undefined
  return useState(initialValue, { ...rest, storageKey: keyOf, ...(wait && { hydrate: 'mounted' as const }) })
}

export function useSmartState<T>(
  initial: T | (() => T),
  options: UseSmartStateReactiveOptions<T> = {}
): UseStateReturn<T> {
  useFull()
  const initialValue = typeof initial === 'function' ? (initial as () => T)() : initial
  const config = configOf(tryUseNuxtApp())
  const { storageKey: source } = options
  const { payloadKey, ...rest } = withDefaults(options as UseSmartStateOptions<T>, config.defaults)
  if (typeof source === 'function') return useFollowingState(initialValue, rest as UseSmartStateReactiveOptions<T>, source)
  if (isRef(source)) return useFollowingState(initialValue, rest as UseSmartStateReactiveOptions<T>, () => source.value)
  // a sessionStorage state gets a payload slot of its own: a localStorage
  // state may use the same storageKey
  const sessionPrefix = !rest.storage && rest.storageType === 'session' ? 'session:' : ''
  const key =
    payloadKey === false ? undefined : payloadKey || (rest.storageKey ? sessionPrefix + rest.storageKey : undefined)

  if (isServer) return useServerState(initialValue, rest, key)

  const nuxtApp = useNuxtApp()
  if (!key) return useClientState(initialValue, rest, undefined, nuxtApp)

  let instances = shared.get(nuxtApp)
  if (!instances) {
    const created = new Map<string, SharedEntry>()
    shared.set(nuxtApp, (instances = created))
    // one hook per app, not per key: hooks are never removed, so one per key
    // would keep every released state alive for the app's whole life
    nuxtApp.vueApp?.onUnmount?.(() => {
      created.forEach((entry) => entry.scope.stop())
      created.clear()
    })
  }
  const registry = instances
  // one state per storage and key, as in the core: the same key on
  // localStorage and on sessionStorage is two states
  const id = `${rest.storage ? `custom ${rest.storage.name ?? ''}` : (rest.storageType ?? 'local')}:${key}`
  let entry = registry.get(id)
  if (!entry) {
    // the instance outlives the component that created it, as the shared
    // state does, until the last component using the key goes; its value
    // stays in the payload and in storage for the next one
    const scope = effectScope(true)
    const result = scope.run(() => useClientState(initialValue, rest, key, nuxtApp))!
    entry = { result: result as UseStateReturn<unknown>, scope, users: 0, pinned: false }
    registry.set(id, entry)
  } else if (rest.persist && rest.storageKey) {
    // as everywhere in the family: a later user's options are merged in
    smartStore(initialValue, coreOptions(rest), undefined, true)
  }
  const current = entry
  if (getCurrentInstance()) {
    current.users++
    onUnmounted(() => {
      current.users--
      if (current.users === 0 && !current.pinned && registry.get(id) === current) {
        current.scope.stop()
        registry.delete(id)
      }
    })
  } else {
    // used outside a component (a plugin, a store): kept for the app's life
    current.pinned = true
  }
  return current.result as UseStateReturn<T>
}
