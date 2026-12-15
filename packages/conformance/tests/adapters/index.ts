import { renderHook, act } from '@testing-library/react'
import {
  createSmartState as createVanilla,
  type SmartStateOptions
} from '@smart-state/core'
import { useSmartState } from '@smart-state/react'
import { createSmartState as createSolid } from '@smart-state/solid'
import { smartState } from '@smart-state/svelte'
import { useState } from '@smart-state/vue'
import { useSmartState as useNuxtSmartState } from '@smart-state/nuxt/runtime'
import { createRoot } from 'solid-js'
import { flushSync } from 'svelte'
import { createApp, defineComponent, effectScope, nextTick, toRaw } from 'vue'
import type { Adapter, Mounted, Options } from './types'

/** The adapters' option types are unions that require storageKey with persist: the suite always passes it. */
const opts = <T>(options: Options<T>): SmartStateOptions<T> => options as unknown as SmartStateOptions<T>
const done = async (): Promise<void> => {}

const react: Adapter = {
  name: 'react',
  mount: <T>(initial: T, options: Options<T>): Mounted<T> => {
    const { result, unmount } = renderHook(() => useSmartState<T>(initial, opts(options)))
    const run = async (fn: () => void): Promise<void> => act(fn)
    return {
      get: () => result.current[0],
      set: (next) => run(() => result.current[1](next)),
      reset: () => run(() => result.current[2].reset()),
      clear: () => run(() => result.current[2].clear()),
      flush: () => run(() => result.current[2].flush()),
      settle: () => run(() => {}),
      unmount: async () => unmount()
    }
  }
}

const vue: Adapter = {
  name: 'vue',
  mount: <T>(initial: T, options: Options<T>): Mounted<T> => {
    const scope = effectScope()
    const [state, set, controls] = scope.run(() => useState<T>(initial, options))!
    const run = async (fn: () => void): Promise<void> => {
      fn()
      await nextTick()
    }
    return {
      get: () => toRaw(state.value) as T,
      set: (next) => run(() => set(next)),
      reset: () => run(controls.reset),
      clear: () => run(controls.clear),
      flush: () => run(controls.flush),
      settle: () => nextTick(),
      unmount: async () => scope.stop()
    }
  }
}

const solid: Adapter = {
  name: 'solid',
  mount: <T>(initial: T, options: Options<T>): Mounted<T> => {
    let dispose = (): void => {}
    const [value, set, controls] = createRoot((d) => {
      dispose = d
      return createSolid<T>(initial, opts(options))
    })
    return {
      get: value,
      set: async (next) => set(next),
      reset: async () => controls.reset(),
      clear: async () => controls.clear(),
      flush: async () => controls.flush(),
      settle: done,
      unmount: async () => dispose()
    }
  }
}

const svelte: Adapter = {
  name: 'svelte',
  mount: <T>(initial: T, options: Options<T>): Mounted<T> => {
    const state = smartState<T>(initial, opts(options))
    // a component reading it: the store contract keeps it subscribed
    const unsubscribe = state.subscribe(() => {})
    const run = async (fn: () => void): Promise<void> => flushSync(fn)
    return {
      get: () => state.current,
      set: (next) => run(() => state.set(next)),
      reset: () => run(state.reset),
      clear: () => run(state.clear),
      flush: () => run(state.flush),
      settle: async () => flushSync(),
      unmount: async () => unsubscribe()
    }
  }
}

const vanilla: Adapter = {
  name: 'vanilla',
  mount: <T>(initial: T, options: Options<T>): Mounted<T> => {
    const state = createVanilla<T>(initial, opts(options))
    state.subscribe(() => {})
    return {
      get: state.get,
      set: async (next) => state.set(next),
      reset: async () => state.reset(),
      clear: async () => state.clear(),
      flush: async () => state.flush(),
      settle: done,
      unmount: async () => state.destroy()
    }
  }
}

// Nuxt's client path (payload, shared instances per key) over Nuxt's app
// stand-in from @smart-state/nuxt's own tests
const nuxt: Adapter = {
  name: 'nuxt',
  // inside a component, as in an app: Nuxt counts the users of a key by
  // component, and lets the key go when the last one unmounts
  mount: <T>(initial: T, options: Options<T>): Mounted<T> => {
    let result!: ReturnType<typeof useNuxtSmartState<T>>
    const app = createApp(
      defineComponent({
        setup() {
          result = useNuxtSmartState<T>(initial, options)
          return () => null
        }
      })
    )
    app.mount(document.createElement('div'))
    const [state, set, controls] = result
    const run = async (fn: () => void): Promise<void> => {
      fn()
      await nextTick()
    }
    return {
      get: () => toRaw(state.value) as T,
      set: (next) => run(() => set(next)),
      reset: () => run(controls.reset),
      clear: () => run(controls.clear),
      flush: () => run(controls.flush),
      settle: () => nextTick(),
      unmount: async () => app.unmount()
    }
  }
}

export const adapters: Adapter[] = [react, vue, nuxt, solid, svelte, vanilla]
