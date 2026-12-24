// Every adapter's lite entry, alone in its page: vitest gives each file its
// own modules, and nothing here installs the full engine.
import { act, renderHook } from '@testing-library/react'
import { useSmartState } from '@smart-state/react/lite'
import { createSmartState as createSolid } from '@smart-state/solid/lite'
import { smartState } from '@smart-state/svelte/lite'
import { useState } from '@smart-state/vue/lite'
import { createRoot } from 'solid-js'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'

interface Mounted {
  get: () => number
  set: (next: (n: number) => number) => void
  clear: () => void
  hydrated: () => boolean
  unmount: () => void
}
const options = (storageKey: string) => ({ persist: true as const, storageKey, syncTabs: true })
const mounts: Record<string, (key: string) => Mounted> = {
  react: (key) => {
    const { result, unmount } = renderHook(() => useSmartState(0, options(key)))
    return {
      get: () => result.current[0],
      set: (next) => act(() => result.current[1](next)),
      clear: () => act(() => result.current[2].clear()),
      hydrated: () => result.current[2].hydrated(),
      unmount
    }
  },
  vue: (key) => {
    const scope = effectScope()
    const [state, set, { clear, hydrated }] = scope.run(() => useState(0, options(key)))!
    return { get: () => state.value, set, clear, hydrated, unmount: () => scope.stop() }
  },
  solid: (key) =>
    createRoot((unmount) => {
      const [get, set, { clear, hydrated }] = createSolid(0, options(key))
      return { get, set, clear, hydrated, unmount }
    }),
  svelte: (key) => {
    const state = smartState(0, options(key))
    const unmount = state.subscribe(() => {})
    return { get: () => state.current, set: state.set, clear: state.clear, hydrated: state.hydrated, unmount }
  }
}

beforeEach(() => localStorage.clear())
afterAll(() => {
  const engine = (globalThis as unknown as Record<symbol, { full: boolean }>)[Symbol.for('@smart-state/core@1.1')]!
  expect(engine.full).toBe(false)
})

describe.each(Object.entries(mounts))('%s/lite', (name, mount) => {
  it('reads, shares, writes, follows other tabs, clears and lets go', () => {
    const key = `lite-${name}`
    localStorage.setItem(key, '41')
    const a = mount(key)
    const b = mount(key)
    expect([a.get(), a.hydrated()]).toEqual([41, true])
    a.set((n) => n + 1)
    expect([b.get(), localStorage.getItem(key)]).toEqual([42, '42'])
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue: '7', storageArea: localStorage })))
    expect([a.get(), b.get()]).toEqual([7, 7])
    a.clear()
    expect([b.get(), localStorage.getItem(key)]).toEqual([0, null])
    a.unmount()
    b.unmount()
    localStorage.setItem(key, '3')
    const c = mount(key)
    expect(c.get()).toBe(3)
    c.unmount()
  })
})
