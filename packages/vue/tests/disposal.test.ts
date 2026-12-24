import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import type { StandardSchemaV1 } from '@smart-state/core'
import { useState } from '../src/useState'

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('disposal', () => {
  it('an in-place deep edit in the same tick as a stopped scope is persisted', () => {
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState({ n: 1 }, { persist: true, storageKey: 'dp1', deepWatch: true })
    )!
    state.value.n = 2
    scope.stop()
    expect(localStorage.getItem('dp1')).toBe('{"n":2}')
  })

  it('a deep edit after an earlier persisted one is persisted at disposal too', async () => {
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState({ n: 1 }, { persist: true, storageKey: 'dp2', deepWatch: true })
    )!
    state.value.n = 2
    await nextTick()
    state.value.n = 3
    scope.stop()
    expect(localStorage.getItem('dp2')).toBe('{"n":3}')
  })

  it('nothing is written at disposal when nothing changed', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    const scope = effectScope()
    scope.run(() => useState({ n: 1 }, { persist: true, storageKey: 'dp3', deepWatch: true }))
    scope.stop()
    expect(set).not.toHaveBeenCalled()
    expect(localStorage.getItem('dp3')).toBeNull()
  })

  it('a value from another tab is not written back at disposal', () => {
    const scope = effectScope()
    scope.run(() => useState({ n: 1 }, { persist: true, storageKey: 'dp4', deepWatch: true, syncTabs: true }))
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'dp4', newValue: '{"n":5}', storageArea: localStorage })
    )
    // the other tab then removed it again, without this tab hearing yet
    const set = vi.spyOn(Storage.prototype, 'setItem')
    scope.stop()
    expect(set).not.toHaveBeenCalled()
  })

  it('a stopped instance no longer follows storage events', () => {
    const scope = effectScope()
    const [state] = scope.run(() => useState(0, { persist: true, storageKey: 'dp5', syncTabs: true }))!
    scope.stop()
    window.dispatchEvent(new StorageEvent('storage', { key: 'dp5', newValue: '3', storageArea: localStorage }))
    window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null, storageArea: localStorage }))
    expect(state.value).toBe(0)
  })
})
