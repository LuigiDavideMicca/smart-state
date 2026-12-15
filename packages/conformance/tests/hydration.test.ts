// The public hydration API: hydrated(), onHydrated() and rehydrate().
import { createSmartState } from '@smart-state/core'
import { describe, expect, it, vi } from 'vitest'

let counter = 0
const freshKey = (): string => `hydration-${++counter}`

describe('hydration API', () => {
  it('sync storage is hydrated after the first get', () => {
    const key = freshKey()
    localStorage.setItem(key, '"stored"')
    const state = createSmartState('initial', { persist: true, storageKey: key })
    expect(state.get()).toBe('stored')
    expect(state.hydrated()).toBe(true)
    state.destroy()
  })

  it('onHydrated fires once and again after rehydrate', async () => {
    const key = freshKey()
    const state = createSmartState('initial', { persist: true, storageKey: key })
    const listener = vi.fn()
    state.onHydrated(listener)
    state.get()
    await Promise.resolve()
    expect(listener).toHaveBeenCalledTimes(1)
    await state.rehydrate()
    expect(listener).toHaveBeenCalledTimes(2)
    state.destroy()
  })

  it('rehydrate picks up an outside write', async () => {
    const key = freshKey()
    const state = createSmartState('initial', { persist: true, storageKey: key })
    expect(state.get()).toBe('initial')
    localStorage.setItem(key, '"outside"')
    await state.rehydrate()
    expect(state.get()).toBe('outside')
    state.destroy()
  })

  it('a state without persistence is hydrated from the start', () => {
    const state = createSmartState('initial')
    expect(state.hydrated()).toBe(true)
    state.destroy()
  })
})

describe('ttl in an open tab', () => {
  it('an expired value is removed from storage, not left behind', async () => {
    const state = createSmartState('init', { persist: true, storageKey: 'ttl-open', ttl: 20 })
    state.set('secret')
    expect(localStorage.getItem('ttl-open')).not.toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(state.get()).toBe('init')
    expect(localStorage.getItem('ttl-open')).toBeNull()
    state.destroy()
  })
})
