import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSmartState, getSmartState, resetSmartState, useSmartState } from '../src/index'

let seq = 0
let KEY = ''

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  KEY = `a${seq++}`
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const fireStorage = (key: string | null, newValue: string | null) =>
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: window.localStorage }))
  })

describe('options changed on a re-render', () => {
  it('turning syncTabs on after mount starts listening to other tabs', () => {
    const { result, rerender } = renderHook(
      ({ sync }: { sync: boolean }) => useSmartState('a', { persist: true, storageKey: KEY, syncTabs: sync }),
      { initialProps: { sync: false } }
    )
    fireStorage(KEY, '"ignored"')
    expect(result.current[0]).toBe('a')
    rerender({ sync: true })
    fireStorage(KEY, '"other"')
    expect(result.current[0]).toBe('other')
  })

  it('switching syncTabs to broadcast after mount opens the channel', () => {
    const names: string[] = []
    vi.stubGlobal(
      'BroadcastChannel',
      class {
        onmessage: unknown = null
        constructor(name: string) {
          names.push(name)
        }
        postMessage() {}
        close() {}
      }
    )
    const { rerender } = renderHook(
      ({ sync }: { sync: false | 'broadcast' }) => useSmartState('a', { persist: true, storageKey: KEY, syncTabs: sync }),
      { initialProps: { sync: false } as { sync: false | 'broadcast' } }
    )
    expect(names).toEqual([])
    rerender({ sync: 'broadcast' })
    expect(names).toEqual([`vss:${KEY}`])
  })

  it('a new writeDebounce applies to the next write', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ debounce }: { debounce?: number }) =>
        useSmartState('', {
          persist: true,
          storageKey: KEY,
          ...(debounce === undefined ? {} : { writeDebounce: debounce })
        }),
      { initialProps: {} as { debounce?: number } }
    )
    rerender({ debounce: 300 })
    act(() => result.current[1]('x'))
    expect(localStorage.getItem(KEY)).toBeNull()
    act(() => vi.advanceTimersByTime(300))
    expect(localStorage.getItem(KEY)).toBe('"x"')
  })

  it('the latest onError closure is called', () => {
    const first = vi.fn()
    const second = vi.fn()
    const failing = { getItem: () => null, setItem: () => { throw new Error('quota') }, removeItem: () => {} }
    const { result, rerender } = renderHook(
      ({ onError }: { onError: () => void }) => useSmartState(0, { persist: true, storageKey: KEY, storage: failing, onError }),
      { initialProps: { onError: first } }
    )
    rerender({ onError: second })
    act(() => result.current[1](1))
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})

describe('debounced writes and other tabs', () => {
  it('a pending write does not bring back an entry another tab just cleared', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() =>
      useSmartState('', { persist: true, storageKey: KEY, syncTabs: true, writeDebounce: 300 })
    )
    act(() => result.current[1]('draft'))
    localStorage.removeItem(KEY)
    fireStorage(KEY, null) // the other tab called clear()
    expect(result.current[0]).toBe('')
    act(() => vi.advanceTimersByTime(300))
    expect(localStorage.getItem(KEY)).toBeNull()
  })
})

describe('long ttl', () => {
  it('a ttl longer than ~24.8 days still resets an open tab when it elapses', () => {
    vi.useFakeTimers()
    const day = 86_400_000
    const { result } = renderHook(() => useSmartState('', { persist: true, storageKey: KEY, ttl: 30 * day }))
    act(() => result.current[1]('remembered'))
    act(() => vi.advanceTimersByTime(29 * day))
    expect(result.current[0]).toBe('remembered')
    act(() => vi.advanceTimersByTime(day + 10))
    expect(result.current[0]).toBe('')
    expect(getSmartState(KEY)).toBe('')
  })
})

describe('reading storage', () => {
  it('parses a plain JSON value once, not twice', () => {
    localStorage.setItem(KEY, '{"a":1}')
    const spy = vi.spyOn(JSON, 'parse')
    const { result } = renderHook(() => useSmartState({ a: 0 }, { persist: true, storageKey: KEY }))
    expect(result.current[0]).toEqual({ a: 1 })
    expect(spy.mock.calls.filter(([raw]) => raw === '{"a":1}')).toHaveLength(1)
  })
})

describe('flush', () => {
  it('flush() writes a pending debounced value right away', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useSmartState('', { persist: true, storageKey: KEY, writeDebounce: 300 }))
    act(() => result.current[1]('draft'))
    expect(localStorage.getItem(KEY)).toBeNull()
    act(() => void result.current[2].flush())
    expect(localStorage.getItem(KEY)).toBe('"draft"')
    act(() => vi.advanceTimersByTime(300))
    expect(localStorage.getItem(KEY)).toBe('"draft"')
  })

  it('flush() without a pending write does nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const { result } = renderHook(() => useSmartState(1, { persist: true, storageKey: KEY }))
    act(() => void result.current[2].flush())
    expect(setItem).not.toHaveBeenCalled()
  })

  it('a pending write lands when the last component using the key unmounts', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() =>
      useSmartState('', { persist: true, storageKey: KEY, writeDebounce: 300 })
    )
    act(() => result.current[1]('typed'))
    unmount()
    expect(localStorage.getItem(KEY)).toBe('"typed"')
  })
})

describe('resetSmartState / clearSmartState', () => {
  it('reset and clear a keyed state from outside React', () => {
    const { result } = renderHook(() => useSmartState('guest', { persist: true, storageKey: KEY }))
    act(() => result.current[1]('luigi'))
    act(() => resetSmartState(KEY))
    expect(result.current[0]).toBe('guest')
    expect(localStorage.getItem(KEY)).toBe('"guest"')
    act(() => result.current[1]('luigi'))
    act(() => clearSmartState(KEY))
    expect(result.current[0]).toBe('guest')
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('are no-ops for a key no component has used', () => {
    localStorage.setItem(KEY, '"kept"')
    expect(() => {
      resetSmartState(KEY)
      clearSmartState(KEY)
    }).not.toThrow()
    expect(localStorage.getItem(KEY)).toBe('"kept"')
  })
})
