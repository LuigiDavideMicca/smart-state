// Built on `createSubscriber` from svelte/reactivity, the runes-era primitive
// for external sources (it is what MediaQuery and fromStore use): reading
// `.current` inside an effect or a template subscribes, and the subscription
// ends when nothing reads it any more. No rune is needed in this file, so it
// ships as plain JavaScript that no consumer has to compile, and works in
// `.svelte` components, `.svelte.js/.ts` modules and on the server alike.
import { onMount } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import type {
  RegistryKey,
  SetSmartState,
  SmartState as CoreSmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  StorageRef
} from '@smart-state/core'
import { bindSmartState, isHydrated, onClient, peekSmartState, watchSmartState } from '@smart-state/core/internal'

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
  /** made in a module, not by a component: nothing tells it when hydration ends */
  #homeless = false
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
      this.#serverView = true
      this.#homeless = !afterMount(() => this.#leaveServerView())
    }
  }

  #leaveServerView(): void {
    if (!this.#serverView) return
    this.#serverView = false
    this.#update?.()
    const value = this.#state.get()
    this.#runs.forEach((run) => run(value))
  }

  /**
   * A state made in a module and first shown by a component: hydration is one
   * synchronous pass, so it is over in the next microtask.
   */
  #shown(): void {
    if (!this.#homeless) return
    this.#homeless = false
    queueMicrotask(() => {
      pageMounted = true
      this.#leaveServerView()
    })
  }

  /** Keep the store for HOLD_MS after the last use (in a browser: a server has nothing to hold). */
  #use(): void {
    if (!onClient()) return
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
    if (this.#homeless) {
      // read by module code, not by a component: the real value
      if (!this.#update) return this.#state.get()
      this.#shown()
    }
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
    this.#shown()
    this.#runs.add(run)
    const off = this.#state.subscribe(run)
    return () => {
      this.#runs.delete(run)
      off()
      this.#letGo()
    }
  }

  /** Back to the initial value (persisted too, when persistence is on). */
  reset = (): void => {
    this.#leaveServerView()
    this.#state.reset()
  }

  /** Remove the persisted entry and go back to the initial value. */
  clear = (): void => {
    this.#leaveServerView()
    this.#state.clear()
  }

  /** Write a pending debounced value to storage now; resolves when it has landed. */
  flush = (): Promise<void> => this.#state.flush()

  /** Whether the stored value has been read (see the core's `hydrated`); reactive in effects and templates. */
  hydrated = (): boolean => {
    // reads the value too: a sync storage is hydrated by its first read
    void this.current
    return !this.#serverView && this.#state.hydrated()
  }

  /** Called when a (re)hydration ends; returns the remover. */
  onHydrated = (listener: () => void): (() => void) => this.#state.onHydrated(listener)

  /** Resolves with the first hydration (never on the server). */
  whenHydrated = (): Promise<void> => this.#state.whenHydrated()

  /** Whether what is set outlives the page (see the core's `persistent`); reactive. */
  persistent = (): boolean => {
    this.#track()
    return this.#state.persistent()
  }

  /** Stop writing to storage; the value goes on in memory. */
  pause = (): void => this.#state.pause()

  /** Write again, starting with what changed while paused. */
  resume = (): void => this.#state.resume()

  /** Read storage again; resolves once the value read is applied. */
  rehydrate = (): Promise<void> => this.#state.rehydrate()
}

/** How long a state used outside any effect stays in memory after its last use. */
const HOLD_MS = 1000

/** Set once a component of this page has mounted: hydration is over. */
let pageMounted = false
/** Whether the page came with Svelte's server HTML; looked up once. */
let serverHtml: boolean | undefined

/** Run when the component being created has mounted; false when none is. */
const afterMount = (leave: () => void): boolean => {
  try {
    onMount(() => {
      pageMounted = true
      leave()
    })
    return true
  } catch {
    return false
  }
}

/**
 * Whether the page is being hydrated from server HTML: in a browser, before
 * the first mount, with Svelte's hydration marker (a `[` comment) in the
 * document. It opens the server's HTML, so the walk ends at once there; a
 * client-only page has next to nothing to walk before its first mount.
 */
const hydratingPage = (): boolean => {
  if (pageMounted || typeof document === 'undefined') return false
  if (serverHtml === undefined) {
    serverHtml = false
    const comments = document.createTreeWalker(document.documentElement, 128 /* NodeFilter.SHOW_COMMENT */)
    while (!serverHtml && comments.nextNode()) serverHtml = (comments.currentNode as Comment).data === '['
  }
  return serverHtml
}

/** A read-only reactive value, and a Svelte store. */
export interface SmartSelection<S> {
  /** The value now; reactive in effects and templates. */
  readonly current: S
  /** Svelte store contract: `run` gets the value now and on every change. */
  subscribe: (run: (value: S) => void) => () => void
}

const follows = <S>(source: string | (() => string), read: (key: string, mounting: boolean) => S, isEqual: (a: S, b: S) => boolean, from?: StorageRef): SmartSelection<S> => {
  const keyOf = (): string => (typeof source === 'function' ? source() : source)
  let last: { value: S } | undefined
  let mounting = hydratingPage()
  /** the value now; the previous one while it is equal */
  const value = (key: string): S => {
    const next = read(key, mounting)
    if (!last || !isEqual(last.value, next)) last = { value: next }
    return last.value
  }
  let update: (() => void) | undefined
  const runs = new Set<() => void>()
  const tell = (): void => {
    update?.()
    runs.forEach((run) => run())
  }
  const leave = (): void => {
    if (!mounting) return
    mounting = false
    const before = last
    value(watched ?? keyOf())
    if (last !== before) tell()
  }
  let homeless = mounting && !afterMount(leave)
  const shown = (): void => {
    if (!homeless) return
    homeless = false
    queueMicrotask(leave)
  }
  let watched: string | undefined
  let stop: (() => void) | undefined
  const watch = (key: string): void => {
    if (key === watched) return
    stop?.()
    watched = key
    stop = watchSmartState(
      key,
      () => {
        const before = last
        value(key)
        if (last !== before) tell()
      },
      from
    )
  }
  const unwatch = (): void => {
    if (update || runs.size > 0) return
    stop?.()
    stop = watched = undefined
  }
  const track = createSubscriber((next) => {
    update = next
    return () => {
      update = undefined
      unwatch()
    }
  })
  return {
    get current() {
      track()
      const key = keyOf()
      if (update) {
        watch(key)
        shown()
      }
      return value(key)
    },
    subscribe: (run) => {
      const key = keyOf()
      const listener = (): void => run(last!.value)
      runs.add(listener)
      watch(key)
      run(value(key))
      shown()
      return () => {
        runs.delete(listener)
        unwatch()
      }
    }
  }
}

/**
 * A slice of a keyed smart state: `.current` changes only when the selected
 * value does (per `isEqual`, `Object.is` by default; `shallowEqual` for a
 * selector that builds an object). Works before the state itself is created
 * (the selector sees `undefined` until then, on the server and while
 * hydrating); the key may be a getter. `from` says which storage is meant when
 * a key is used in two.
 */
export function smartSelector<K extends RegistryKey, S>(
  storageKey: K | (() => K),
  selector: (value: SmartStateRegistry[K] | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): SmartSelection<S>
export function smartSelector<T, S>(
  storageKey: string | (() => string),
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): SmartSelection<S>
export function smartSelector<T, S>(
  storageKey: string | (() => string),
  selector: (value: T | undefined) => S,
  isEqual: (a: S, b: S) => boolean = Object.is,
  from?: StorageRef
): SmartSelection<S> {
  return follows(
    storageKey,
    (key, mounting) => selector(mounting ? undefined : (peekSmartState(key, from) as T | undefined)),
    isEqual,
    from
  )
}

/** Whether a keyed smart state has read its stored value: `.current` is false on the server, while hydrating and until an async storage answers. */
export function smartHydrated(storageKey: string | (() => string), from?: StorageRef): SmartSelection<boolean> {
  return follows(storageKey, (key, mounting) => !mounting && isHydrated(key, from), Object.is, from)
}
