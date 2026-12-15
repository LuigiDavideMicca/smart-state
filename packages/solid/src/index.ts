// @smart-state/solid: the Solid binding of the smart-state family, over the
// framework-free store of @smart-state/core. Works with Solid 1.8+ and 2.x:
// the few APIs that moved between them are looked up, not imported by name.
import * as solid from 'solid-js'
import { createSignal, getOwner, onCleanup, type Accessor } from 'solid-js'
import {
  isClient,
  type PersistOptions,
  type SetSmartState,
  type SmartStateControls,
  type SmartStateOptions
} from '@smart-state/core'
import {
  bindSmartState as createStore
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

/** reset/clear/flush, the hydration API, and destroy() for a state made outside any owner. */
export interface SmartSignalControls extends SmartStateControls {
  /** Let go of the state: stop listening and free the key if nothing else uses it. Done by the owner's cleanup inside one. */
  destroy: () => void
}

/** `[value, setValue, controls]`: an accessor, a setter and the controls. */
export type SmartSignal<T> = [Accessor<T>, SetSmartState<T>, SmartSignalControls]

/** The options of `createSmartState`: the core's, with a storage key that may be an accessor. */
export type SolidSmartStateOptions<T> = SmartStateOptions<T> | (Omit<PersistOptions<T>, 'storageKey'> & { storageKey: Accessor<string> })

type Lifecycle = (fn: () => void) => void
const api = solid as unknown as {
  /** Solid 2 */
  isHydrating?: () => boolean
  onSettled?: Lifecycle
  /** Solid 1 */
  sharedConfig?: { context?: unknown }
  onMount?: Lifecycle
}

const hydrating = (): boolean =>
  typeof api.isHydrating === 'function' ? api.isHydrating() : Boolean(api.sharedConfig?.context)

/**
 * A signal that remembers: persistent, shared by key with every other user in
 * this tab (any framework), synced across tabs, with TTL, versioned
 * migrations, validation and debounced writes.
 *
 * SSR-safe: the server renders the initial value and never touches storage;
 * while hydrating, the client renders the initial value too and switches to
 * the stored one once mounted. Client-only renders read storage at once.
 * Inside a component or root, the subscription ends with its owner.
 */
export function createSmartState<T>(
  initialValue: T | (() => T),
  options: SolidSmartStateOptions<T> = {}
): SmartSignal<T> {
  const source = (options as { storageKey?: string | Accessor<string> }).storageKey
  const keyOf = (): string | undefined => (typeof source === 'function' ? source() : source)
  const open = (key: string | undefined) => createStore(initialValue, { ...options, storageKey: key } as SmartStateOptions<T>)
  let key = keyOf()
  let state = open(key)
  /** the store of the key the accessor names now (a reactive key switches it) */
  const live = () => {
    const next = keyOf()
    if (next !== key) {
      unsubscribe?.()
      key = next
      state = open(key)
      if (isClient) unsubscribe = state.subscribe(() => bump(0))
    }
    return state
  }
  let unsubscribe: (() => void) | undefined
  const controls: SmartSignalControls = {
    reset: () => live().reset(),
    clear: () => live().clear(),
    flush: () => live().flush(),
    hydrated: () => !serverView && live().hydrated(),
    onHydrated: (listener) => live().onHydrated(listener),
    rehydrate: () => live().rehydrate(),
    destroy: () => {
      unsubscribe?.()
      unsubscribe = undefined
    }
  }
  const [version, bump] = createSignal(0, { equals: false })
  if (!isClient) return [() => live().get(), (next) => live().set(next), controls]

  let serverView = getOwner() !== null && hydrating()
  const value: Accessor<T> = () => {
    version()
    const current = live()
    return serverView ? current.initial : current.get()
  }
  unsubscribe = state.subscribe(() => bump(0))
  if (serverView) {
    const afterMount = api.onSettled ?? api.onMount
    afterMount?.(() => {
      serverView = false
      bump(0)
    })
  }
  if (getOwner()) onCleanup(() => controls.destroy())

  const set: SetSmartState<T> = (next) => {
    if (serverView) {
      serverView = false
      bump(0)
    }
    live().set(next)
  }
  return [value, set, controls]
}
