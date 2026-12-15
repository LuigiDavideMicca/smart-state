// @smart-state/svelte: the Svelte 5 binding of the smart-state family, over
// the framework-free store of @smart-state/core.
//
// Built on `createSubscriber` from svelte/reactivity, the runes-era primitive
// for external sources (it is what MediaQuery and fromStore use): reading
// `.current` inside an effect or a template subscribes, and the subscription
// ends when nothing reads it any more. No rune is needed in this file, so it
// ships as plain JavaScript that no consumer has to compile, and works in
// `.svelte` components, `.svelte.js/.ts` modules and on the server alike.
import { createSubscriber } from 'svelte/reactivity'
import {
  type SetSmartState,
  type SmartState as CoreSmartState,
  type SmartStateControls,
  type SmartStateOptions
} from '@smart-state/core'
import {
  bindSmartState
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

/**
 * A reactive value that remembers. Read and assign `.current` (runes style);
 * it is also a Svelte store (`subscribe`, `set`, `update`), so `$name` works
 * in components and it plugs into Svelte 4 style code.
 */
export class SmartState<T> implements SmartStateControls {
  readonly #state: CoreSmartState<T>
  readonly #track: () => void

  constructor(initialValue: T | (() => T), options: SmartStateOptions<T> = {}) {
    const state = (this.#state = bindSmartState(initialValue, options))
    this.#track = createSubscriber((update) => state.subscribe(update))
  }

  /** The current value; reactive in effects and templates. */
  get current(): T {
    this.#track()
    return this.#state.get()
  }

  set current(value: T) {
    this.#state.set(() => value)
  }

  /** The initial value (a lazy initializer has run). */
  get initial(): T {
    return this.#state.initial
  }

  /** Set a value, or update it from the current one (store contract). */
  set: SetSmartState<T> = (next) => this.#state.set(next)

  /** Update from the current value (store contract). */
  update = (updater: (current: T) => T): void => this.#state.set(updater)

  /** Svelte store contract: `run` gets the value now and on every change. */
  subscribe = (run: (value: T) => void): (() => void) => {
    run(this.#state.get())
    return this.#state.subscribe(run)
  }

  /** Back to the initial value (persisted too, when persistence is on). */
  reset = (): void => this.#state.reset()

  /** Remove the persisted entry and go back to the initial value. */
  clear = (): void => this.#state.clear()

  /** Write a pending debounced value to storage now; resolves when it has landed. */
  flush = (): Promise<void> => this.#state.flush()

  /** Whether the stored value has been read (see the core's `hydrated`). */
  hydrated = (): boolean => this.#state.hydrated()

  /** Called when a (re)hydration ends; returns the remover. */
  onHydrated = (listener: () => void): (() => void) => this.#state.onHydrated(listener)

  /** Read storage again; resolves once the value read is applied. */
  rehydrate = (): Promise<void> => this.#state.rehydrate()
}

/**
 * A reactive value that remembers: persistent, shared by key with every other
 * user in this tab (any framework), synced across tabs, with TTL, versioned
 * migrations, validation and debounced writes. On the server it renders the
 * initial value and never touches storage.
 *
 * ```svelte
 * <script>
 *   import { smartState } from '@smart-state/svelte'
 *   const theme = smartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
 * </script>
 * <button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>
 *   {theme.current}
 * </button>
 * ```
 */
export function smartState<T>(initialValue: T | (() => T), options: SmartStateOptions<T> = {}): SmartState<T> {
  return new SmartState(initialValue, options)
}
