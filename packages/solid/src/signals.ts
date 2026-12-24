// The signals, over the keyed stores of @smart-state/core. Works with Solid
// 1.8+ and 2.x: only what both export is used, by name. `import * as solid`
// made bundlers keep all of solid-js (12 kB for 3).
import { createEffect, createMemo, createSignal, getOwner, onCleanup, sharedConfig, type Accessor } from 'solid-js'
import type {
  PersistOptions,
  RegistryKey,
  SetSmartState,
  SmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  StorageRef
} from '@smart-state/core'
import { bindSmartState, isHydrated, onClient, peekSmartState, watchSmartState } from '@smart-state/core/internal'

/** reset/clear/flush, the hydration API, and destroy() for a state made outside any owner. */
export interface SmartSignalControls extends SmartStateControls {
  /** Let go of the state: stop listening and free the key if nothing else uses it. Done by the owner's cleanup inside one. */
  destroy: () => void
}

/** `[value, setValue, controls]`: an accessor, a setter and the controls. */
export type SmartSignal<T> = [Accessor<T>, SetSmartState<T>, SmartSignalControls]

/** The options of `createSmartState`: the core's, with a storage key that may be an accessor. */
export type SolidSmartStateOptions<T> = SmartStateOptions<T> | (Omit<PersistOptions<T>, 'storageKey'> & { storageKey: Accessor<string> })

/** `context` is Solid 1's, `hydrating` Solid 2's. */
const hydration = sharedConfig as { context?: unknown; hydrating?: boolean }

/** While server HTML is being hydrated: true, until `leave` runs once mounted. */
const serverViewOf = (leave: () => void): boolean => {
  if (getOwner() === null || !(hydration.context || hydration.hydrating)) return false
  // Solid 1 runs an effect's one function after the render; Solid 2 runs the
  // first function during it and the second after
  const second = 'hydrating' in hydration
  ;(createEffect as (compute: () => void, effect?: () => void) => void)(
    () => {
      if (!second) leave()
    },
    second ? leave : undefined
  )
  return true
}

/** The signal, on whichever engine its entry installed. */
export function createBoundState<T>(
  initialValue: T | (() => T),
  options: SolidSmartStateOptions<T> = {}
): SmartSignal<T> {
  const source = (options as { storageKey?: string | Accessor<string> }).storageKey
  const keyOf = (): string | undefined => (typeof source === 'function' ? source() : source)
  const open = (key: string | undefined): SmartState<T> =>
    bindSmartState(initialValue, { ...options, storageKey: key } as SmartStateOptions<T>)
  const client = onClient()
  const [version, bump] = createSignal(0, { equals: false })
  let key = keyOf()
  let state = open(key)
  let destroyed = false
  let unsubscribe: (() => void) | undefined
  const follow = (): void => {
    if (client && !destroyed) unsubscribe = state.subscribe(() => bump(0))
  }
  /** the state of the key the accessor names now (a reactive key switches it) */
  const live = (): SmartState<T> => {
    const next = keyOf()
    if (next !== key) {
      unsubscribe?.()
      unsubscribe = undefined
      key = next
      state = open(key)
      follow()
    }
    return state
  }
  let serverView = false
  const leaveServerView = (): void => {
    if (!serverView) return
    serverView = false
    bump(0)
  }
  if (client) serverView = serverViewOf(leaveServerView)
  follow()
  // an async storage that answers with the value already shown changes only
  // the hydration status
  const controls: SmartSignalControls = {
    reset: () => (leaveServerView(), live().reset()),
    clear: () => (leaveServerView(), live().clear()),
    flush: () => live().flush(),
    hydrated: () => {
      version()
      if (serverView) return false
      const current = live()
      current.get()
      return current.hydrated()
    },
    onHydrated: (listener) => live().onHydrated(listener),
    whenHydrated: () => live().whenHydrated(),
    persistent: () => (version(), live().persistent()),
    pause: () => live().pause(),
    resume: () => live().resume(),
    rehydrate: () => live().rehydrate(),
    destroy: () => {
      destroyed = true
      unsubscribe?.()
      unsubscribe = undefined
    }
  }
  if (client && getOwner()) onCleanup(() => controls.destroy())
  return [
    () => {
      version()
      const current = live()
      return serverView ? current.initial : current.get()
    },
    (next) => {
      leaveServerView()
      live().set(next)
    },
    controls
  ]
}

/** What `read` gives for a key, read again when the key's state changes. */
const follows = <S>(source: string | Accessor<string>, read: (key: string, mounting: boolean) => S, isEqual: (a: S, b: S) => boolean, from?: StorageRef): Accessor<S> => {
  const [version, bump] = createSignal(0, { equals: false })
  let serverView = serverViewOf(() => {
    serverView = false
    bump(0)
  })
  let key: string | undefined
  let stop: (() => void) | undefined
  let last: { value: S } | undefined
  if (getOwner()) onCleanup(() => stop?.())
  return createMemo(() => {
    version()
    const next = typeof source === 'function' ? source() : source
    if (next !== key) {
      stop?.()
      key = next
      stop = watchSmartState(key, () => bump(0), from)
    }
    const value = read(key, serverView)
    if (!last || !isEqual(last.value, value)) last = { value }
    return last.value
  })
}

/**
 * A slice of a keyed smart state, as an accessor that changes only when the
 * selected value does (per `isEqual`, `Object.is` by default; `shallowEqual`
 * for a selector that builds an object). Works before the state itself is
 * created (the selector sees `undefined` until then, on the server and while
 * hydrating); the key may be an accessor. `from` says which storage is meant
 * when a key is used in two.
 */
export function createSmartSelector<K extends RegistryKey, S>(
  storageKey: K | Accessor<K>,
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): Accessor<S>
export function createSmartSelector<T, S>(
  storageKey: string | Accessor<string>,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): Accessor<S>
export function createSmartSelector<T, S>(
  storageKey: string | Accessor<string>,
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is,
  from?: StorageRef
): Accessor<S> {
  return follows(
    storageKey,
    (key, mounting) => selector(mounting ? undefined : (peekSmartState(key, from) as T | undefined)),
    isEqual,
    from
  )
}

/** Whether a keyed smart state has read its stored value: false on the server, while hydrating and until an async storage answers. */
export function createSmartHydrated(storageKey: string | Accessor<string>, from?: StorageRef): Accessor<boolean> {
  return follows(storageKey, (key, mounting) => !mounting && isHydrated(key, from), Object.is, from)
}
