// @smart-state/solid: the Solid binding of the smart-state family, over the
// framework-free store of @smart-state/core. Works with Solid 1.8+ and 2.x:
// the few APIs that moved between them are looked up, not imported by name.
import * as solid from 'solid-js'
import { createSignal, getOwner, onCleanup, type Accessor } from 'solid-js'
import {
  isClient,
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

/** `[value, setValue, controls]`: an accessor, a setter and reset/clear/flush. */
export type SmartSignal<T> = [Accessor<T>, SetSmartState<T>, SmartStateControls]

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
  options: SmartStateOptions<T> = {}
): SmartSignal<T> {
  const state = createStore(initialValue, options)
  const controls: SmartStateControls = {
    reset: state.reset,
    clear: state.clear,
    flush: state.flush,
    hydrated: state.hydrated,
    onHydrated: state.onHydrated,
    rehydrate: state.rehydrate
  }
  if (!isClient) return [state.get, state.set, controls]

  const [version, bump] = createSignal(0, { equals: false })
  let serverView = getOwner() !== null && hydrating()
  const value: Accessor<T> = () => {
    version()
    return serverView ? state.initial : state.get()
  }
  const unsubscribe = state.subscribe(() => bump(0))
  if (serverView) {
    const afterMount = api.onSettled ?? api.onMount
    afterMount?.(() => {
      serverView = false
      bump(0)
    })
  }
  if (getOwner()) onCleanup(unsubscribe)

  const set: SetSmartState<T> = (next) => {
    if (serverView) {
      serverView = false
      bump(0)
    }
    state.set(next)
  }
  return [value, set, controls]
}
