import { act, renderHook } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSmartState, getSmartState, resetSmartState, setSmartState, subscribeSmartState, useSmartState } from '../src/index'

let seq = 0
let KEY = ''

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  KEY = `m${seq++}`
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('stores no longer used are freed', () => {
  it('mounting and unmounting 100 distinct keys leaves no store, timer or option behind', () => {
    vi.useFakeTimers()
    const keys = Array.from({ length: 100 }, (_, i) => `${KEY}-draft-${i}`)
    for (const key of keys) {
      const hook = renderHook(() => useSmartState('first', { persist: true, storageKey: key, ttl: 60_000, writeDebounce: 300 }))
      act(() => hook.result.current[1]('typed'))
      hook.unmount() // flushes the pending write, then frees the store
      expect(localStorage.getItem(key)).toContain('typed')
    }
    expect(vi.getTimerCount()).toBe(0) // no debounce or expiry timer kept alive
    const warn = vi.spyOn(console, 'warn')
    for (const key of keys) {
      localStorage.removeItem(key)
      // A store kept alive would still hold 'typed' and the first initial value.
      const hook = renderHook(() => useSmartState('second', { persist: true, storageKey: key }))
      expect(hook.result.current[0]).toBe('second')
      hook.unmount()
    }
    expect(warn).not.toHaveBeenCalled() // no options mismatch with a forgotten store
    expect(vi.getTimerCount()).toBe(0)
  })

  it('getSmartState still reads the persisted value after the last component unmounts', () => {
    const hook = renderHook(() => useSmartState({ n: 0 }, { persist: true, storageKey: KEY, version: 1 }))
    act(() => hook.result.current[1]({ n: 5 }))
    hook.unmount()
    expect(getSmartState(KEY)).toEqual({ n: 5 })
    localStorage.setItem(KEY, '{"__vss":1,"value":"{\\"n\\":6}","v":1}') // changed by another tab meanwhile
    expect(getSmartState(KEY)).toEqual({ n: 6 })
    expect(getSmartState(`${KEY}-never-used`)).toBeUndefined()
  })

  it('setSmartState, resetSmartState and clearSmartState still write storage after the last component unmounts', () => {
    const hook = renderHook(() => useSmartState(1, { persist: true, storageKey: KEY, writeDebounce: 300 }))
    hook.unmount()
    setSmartState<number>(KEY, (n) => n + 1)
    expect(localStorage.getItem(KEY)).toBe('2') // written at once: no component left to wait for
    resetSmartState(KEY)
    expect(localStorage.getItem(KEY)).toBe('1')
    clearSmartState(KEY)
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(getSmartState(KEY)).toBe(1)
  })

  it('a subscribeSmartState listener keeps the store alive and sees writes', () => {
    const hook = renderHook(() => useSmartState(1, { persist: true, storageKey: KEY }))
    const seen: number[] = []
    const off = subscribeSmartState<number>(KEY, (n) => seen.push(n))
    hook.unmount()
    setSmartState<number>(KEY, 2)
    expect(seen).toEqual([2])
    off()
    expect(getSmartState(KEY)).toBe(2)
  })

  it('a listener subscribed after the last unmount sees the persisted value', () => {
    const hook = renderHook(() => useSmartState(1, { persist: true, storageKey: KEY }))
    act(() => hook.result.current[1](3))
    hook.unmount()
    const seen: number[] = []
    const off = subscribeSmartState<number>(KEY, (n) => seen.push(n))
    setSmartState<number>(KEY, (n) => n + 1)
    expect(seen).toEqual([4])
    off()
  })

  it('StrictMode double effects keep components on one store', () => {
    const options = { persist: true as const, storageKey: KEY }
    const a = renderHook(() => useSmartState(0, options), { wrapper: StrictMode })
    const b = renderHook(() => useSmartState(0, options), { wrapper: StrictMode })
    act(() => a.result.current[1](7))
    expect(b.result.current[0]).toBe(7)
    act(() => b.result.current[1](8))
    expect(a.result.current[0]).toBe(8)
    a.unmount()
    act(() => b.result.current[1](9))
    expect(getSmartState(KEY)).toBe(9)
    b.unmount()
    expect(getSmartState(KEY)).toBe(9)
  })
})
