import { flushSync } from 'svelte'
import { get } from 'svelte/store'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSmartState, SmartState, smartState } from '../src/index'

let counter = 0
const freshKey = (): string => `svelte-${++counter}`

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('smartState (svelte 5)', () => {
  it('has a reactive .current that effects follow', () => {
    const key = freshKey()
    const count = smartState(0, { persist: true, storageKey: key })
    const seen: number[] = []
    const stop = $effect.root(() => {
      $effect(() => {
        seen.push(count.current)
      })
    })
    flushSync()
    count.current = 1
    flushSync()
    count.set((n) => n + 1)
    flushSync()
    expect(seen).toEqual([0, 1, 2])
    expect(localStorage.getItem(key)).toBe('2')
    stop()
  })

  it('follows writes from another user of the key', () => {
    const key = freshKey()
    const a = smartState('x', { persist: true, storageKey: key })
    const b = smartState('x', { persist: true, storageKey: key })
    const seen: string[] = []
    const stop = $effect.root(() => {
      $effect(() => {
        seen.push(a.current)
      })
    })
    flushSync()
    b.current = 'y'
    flushSync()
    expect(seen).toEqual(['x', 'y'])
    expect(getSmartState(key)).toBe('y')
    stop()
  })

  it('stops listening when no effect reads it, freeing the key once idle', () => {
    vi.useFakeTimers()
    const key = freshKey()
    const state = smartState('a', { persist: true, storageKey: key })
    const stop = $effect.root(() => {
      $effect(() => {
        void state.current
      })
    })
    flushSync()
    stop()
    flushSync()
    // held for a second after its last use, then freed: read from storage again
    vi.advanceTimersByTime(1000)
    localStorage.setItem(key, '"later"')
    expect(state.current).toBe('later')
    vi.useRealTimers()
  })

  it('is a Svelte store: subscribe, set, update, $store', () => {
    const key = freshKey()
    const state = smartState(1, { persist: true, storageKey: key })
    const run = vi.fn()
    const unsubscribe = state.subscribe(run)
    expect(run).toHaveBeenLastCalledWith(1)
    state.update((n) => n * 10)
    expect(run).toHaveBeenLastCalledWith(10)
    expect(get(state)).toBe(10)
    unsubscribe()
    state.set(11)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('assigning .current stores functions as values, not updaters', () => {
    const fn = (): number => 1
    const state = new SmartState<() => number>(() => () => 0)
    state.current = fn
    expect(state.current).toBe(fn)
  })

  it('reset, clear and flush', () => {
    vi.useFakeTimers()
    const key = freshKey()
    const state = smartState('a', { persist: true, storageKey: key, writeDebounce: 1000 })
    // debouncing needs a reader (a template, an effect): with none, the state
    // is not kept in memory and each write goes straight to storage
    const unsubscribe = state.subscribe(() => {})
    state.current = 'b'
    expect(localStorage.getItem(key)).toBeNull()
    state.flush()
    expect(localStorage.getItem(key)).toBe('"b"')
    state.reset()
    expect(localStorage.getItem(key)).toBe('"a"')
    state.clear()
    expect(localStorage.getItem(key)).toBeNull()
    expect(state.initial).toBe('a')
    unsubscribe()
    vi.useRealTimers()
  })
})
