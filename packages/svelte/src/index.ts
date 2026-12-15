// @smart-state/svelte: the Svelte 5 binding of the smart-state family, over
// the framework-free store of @smart-state/core.
//
// Built on `createSubscriber` from svelte/reactivity, the runes-era primitive
// for external sources (it is what MediaQuery and fromStore use): reading
// `.current` inside an effect or a template subscribes, and the subscription
// ends when nothing reads it any more. No rune is needed in this file, so it
// ships as plain JavaScript that no consumer has to compile, and works in
// `.svelte` components, `.svelte.js/.ts` modules and on the server alike.
import { onMount } from 'svelte'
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

/**
 * A reactive value that remembers. Read and assign `.current` (runes style);
 * it is also a Svelte store (`subscribe`, `set`, `update`), so `$name` works
 * in components and it plugs into Svelte 4 style code.
 */
export class SmartState<T> implements SmartStateControls {
  readonly #state: CoreSmartState<T>
  readonly #track: () => void
  /** tells the effects reading `.current` to read again */
  #update: (() => void) | undefined
  /** store-contract subscribers, re-run when the hydration view ends */
  readonly #runs = new Set<(value: T) => void>()
  /** while hydrating server HTML: show the initial value, as the server did */
  #serverView = false
  /** held after a use no effect tracks, so reads don't re-decode and writes debounce */
  #held: (() => void) | undefined
  #lastUse = 0

  constructor(initialValue: T | (() => T), options: SmartStateOptions<T> = {}) {
    const state = (this.#state = bindSmartState(initialValue, options))
    this.#track = createSubscriber((update) => {
      this.#update = update
      const off = state.subscribe(update)
      return () => {
        off()
        this.#update = undefined
        this.#letGo()
      }
    })
    if (options.persist && hydratingPage()) {
      try {
        onMount(() => this.#leaveServerView())
        this.#serverView = true
      } catch {
        // not created by a component: nothing is being hydrated through it
      }
    }
  }

  #leaveServerView(): void {
    pageMounted = true
    if (!this.#serverView) return
    this.#serverView = false
    this.#update?.()
    const value = this.#state.get()
    this.#runs.forEach((run) => run(value))
  }

  /** Keep the store for HOLD_MS after the last use. */
  #use(): void {
    this.#lastUse = Date.now()
    if (this.#held) return
    this.#held = this.#state.subscribe(() => {})
    const check = (): void => {
      const idle = Date.now() - this.#lastUse
      if (idle < HOLD_MS) return void setTimeout(check, HOLD_MS - idle)
      this.#held?.()
      this.#held = undefined
    }
    setTimeout(check, HOLD_MS)
  }

  /** The last real user left: no reason to hold on any longer. */
  #letGo(): void {
    this.#held?.()
    this.#held = undefined
  }

  #view(): T {
    return this.#serverView ? this.#state.initial : this.#state.get()
  }

  /** The current value; reactive in effects and templates. */
  get current(): T {
    this.#track()
    this.#use()
    return this.#view()
  }

  set current(value: T) {
    this.#use()
    this.#serverView = false
    this.#state.set(() => value)
  }

  /** The initial value (a lazy initializer has run). */
  get initial(): T {
    return this.#state.initial
  }

  /** Set a value, or update it from the current one (store contract). */
  set: SetSmartState<T> = (next) => {
    this.#use()
    this.#serverView = false
    this.#state.set(next)
  }

  /** Update from the current value (store contract). */
  update = (updater: (current: T) => T): void => this.set(updater)

  /** Svelte store contract: `run` gets the value now and on every change. */
  subscribe = (run: (value: T) => void): (() => void) => {
    run(this.#view())
    this.#runs.add(run)
    const off = this.#state.subscribe(run)
    return () => {
      this.#runs.delete(run)
      off()
      this.#letGo()
    }
  }

  /** Back to the initial value (persisted too, when persistence is on). */
  reset = (): void => this.#state.reset()

  /** Remove the persisted entry and go back to the initial value. */
  clear = (): void => this.#state.clear()

  /** Write a pending debounced value to storage now; resolves when it has landed. */
  flush = (): Promise<void> => this.#state.flush()

  /** Whether the stored value has been read (see the core's `hydrated`). */
  hydrated = (): boolean => !this.#serverView && this.#state.hydrated()

  /** Called when a (re)hydration ends; returns the remover. */
  onHydrated = (listener: () => void): (() => void) => this.#state.onHydrated(listener)

  /** Read storage again; resolves once the value read is applied. */
  rehydrate = (): Promise<void> => this.#state.rehydrate()
}

/** How long a state used outside any effect stays in memory after its last use. */
const HOLD_MS = 1000

/** Set once a component of this page has mounted: hydration is over. */
let pageMounted = false

/**
 * Whether the page is being hydrated from server HTML: in a browser, before
 * the first mount, with Svelte's hydration markers in the document.
 */
const hydratingPage = (): boolean =>
  typeof document !== 'undefined' && !pageMounted && document.documentElement.innerHTML.includes('<!--[-->')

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
