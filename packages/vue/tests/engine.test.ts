// Vue on the core engine: one store per key with every other binding.
import { peekSmartState } from '@smart-state/core/internal'
import { createSmartState } from '@smart-state/core'
import { effectScope, nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useState } from '../src/index'

let counter = 0
const freshKey = (): string => `vue-engine-${++counter}`

describe('Vue on the core store', () => {
  it('vue and vanilla on one key share one store', async () => {
    const key = freshKey()
    const getItem = vi.spyOn(Storage.prototype, 'getItem')
    const scope = effectScope()
    const [state] = scope.run(() => useState('initial', { persist: true, storageKey: key }))!
    const vanilla = createSmartState('initial', { persist: true, storageKey: key })
    expect(getItem.mock.calls.filter(([k]) => k === key)).toHaveLength(1)
    state.value = 'from vue'
    await nextTick()
    expect(peekSmartState(key)).toBe('from vue')
    expect(vanilla.get()).toBe('from vue')
    vanilla.set('from vanilla')
    expect(state.value).toBe('from vanilla')
    getItem.mockRestore()
    vanilla.destroy()
    scope.stop()
  })

  it('deep mutation persists through the core store', async () => {
    const key = freshKey()
    const scope = effectScope()
    const [state] = scope.run(() => useState({ items: [] as string[] }, { persist: true, storageKey: key, deepWatch: true }))!
    state.value.items.push('a')
    await nextTick()
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ items: ['a'] })
    expect(peekSmartState(key)).toEqual({ items: ['a'] })
    scope.stop()
  })

  it('the controls carry the hydration API', async () => {
    const key = freshKey()
    const scope = effectScope()
    const [, , controls] = scope.run(() => useState(0, { persist: true, storageKey: key }))!
    expect(controls.hydrated()).toBe(true)
    await expect(controls.rehydrate()).resolves.toBeUndefined()
    scope.stop()
  })

  it('writeDebounce defers serialization too', async () => {
    vi.useFakeTimers()
    const key = freshKey()
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState({ text: '' }, { persist: true, storageKey: key, deepWatch: true, writeDebounce: 300 })
    )!
    const stringify = vi.spyOn(JSON, 'stringify')
    for (const letter of 'typing it') {
      state.value.text += letter
      await nextTick()
    }
    vi.advanceTimersByTime(300)
    expect(stringify.mock.calls.length).toBeLessThanOrEqual(2)
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ text: 'typing it' })
    stringify.mockRestore()
    vi.useRealTimers()
    scope.stop()
  })

  it('an in-place edit without deepWatch is not persisted', async () => {
    const key = freshKey()
    const scope = effectScope()
    const [state] = scope.run(() => useState({ items: [] as string[] }, { persist: true, storageKey: key }))!
    state.value.items.push('a')
    await nextTick()
    expect(localStorage.getItem(key)).toBeNull()
    scope.stop()
  })
})
