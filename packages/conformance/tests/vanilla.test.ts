// The vanilla store lives until destroy(): no subscriber needed for
// debounced writes, the TTL or tab sync. Bindings use bindSmartState, which
// lives only while something subscribes.
import {
  createSmartState,
  getSmartState
} from '@smart-state/core'
import {
  bindSmartState
} from '@smart-state/core/internal'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let counter = 0
const freshKey = (): string => `vanilla-${++counter}`
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('createSmartState stays alive until destroy()', () => {
  it('debounces writes without a subscriber, and destroy() flushes them', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const key = freshKey()
    const draft = createSmartState('', { persist: true, storageKey: key, writeDebounce: 500 })
    draft.set('h')
    draft.set('he')
    expect(localStorage.getItem(key)).toBeNull()
    vi.advanceTimersByTime(500)
    expect(localStorage.getItem(key)).toBe('"he"')
    draft.set('hey')
    expect(localStorage.getItem(key)).toBe('"he"')
    draft.destroy()
    expect(localStorage.getItem(key)).toBe('"hey"')
  })

  it('expires on time without a subscriber', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const key = freshKey()
    const token = createSmartState('none', { persist: true, storageKey: key, ttl: 1_000 })
    token.set('secret')
    vi.advanceTimersByTime(1_001)
    expect(token.get()).toBe('none')
    token.destroy()
  })

  it('follows other tabs over a BroadcastChannel without a subscriber', async () => {
    const key = freshKey()
    const state = createSmartState('a', { persist: true, storageKey: key, syncTabs: 'broadcast' })
    const otherTab = new BroadcastChannel(`vss:${key}`)
    otherTab.postMessage('"from-another-tab"')
    await wait(30)
    expect(state.get()).toBe('from-another-tab')
    otherTab.close()
    state.destroy()
  })

  it('stays in memory without a subscriber: a value written behind its back is not read', () => {
    const key = freshKey()
    const state = createSmartState('a', { persist: true, storageKey: key })
    state.set('b')
    localStorage.setItem(key, '"behind its back"')
    expect(state.get()).toBe('b')
    expect(getSmartState(key)).toBe('b')
    state.destroy()
  })

  it('after destroy() the key is freed: reads come from storage, writes go to it', () => {
    const key = freshKey()
    const state = createSmartState('a', { persist: true, storageKey: key })
    state.set('b')
    state.destroy()
    localStorage.setItem(key, '"written-meanwhile"')
    expect(state.get()).toBe('written-meanwhile')
    state.set('c')
    expect(localStorage.getItem(key)).toBe('"c"')
  })

  it('destroy() leaves the key to other users, and can be called twice', () => {
    const key = freshKey()
    const a = createSmartState(0, { persist: true, storageKey: key })
    const b = createSmartState(0, { persist: true, storageKey: key })
    a.set(1)
    a.destroy()
    a.destroy()
    expect(b.get()).toBe(1)
    b.set(2)
    expect(a.get()).toBe(2)
    b.destroy()
  })
})

describe('bindSmartState lives only while something subscribes', () => {
  it('is freed when nothing subscribes, and a write goes straight to storage', () => {
    const key = freshKey()
    const state = bindSmartState('', { persist: true, storageKey: key, writeDebounce: 10_000 })
    state.set('now')
    expect(localStorage.getItem(key)).toBe('"now"')
    localStorage.setItem(key, '"written-meanwhile"')
    expect(state.get()).toBe('written-meanwhile')
  })

  it('debounces while subscribed, and flushes when the last subscriber leaves', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const key = freshKey()
    const state = bindSmartState('', { persist: true, storageKey: key, writeDebounce: 10_000 })
    const stop = state.subscribe(() => {})
    state.set('typed')
    expect(localStorage.getItem(key)).toBeNull()
    stop()
    expect(localStorage.getItem(key)).toBe('"typed"')
  })
})
