import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSmartState } from '../src/index'

let seq = 0
let KEY = ''

beforeEach(() => {
  localStorage.clear()
  KEY = `t${seq++}`
  vi.useFakeTimers()
})

afterEach(() => vi.useRealTimers())

it('a debounced write lands writeDebounce ms after the last keystroke, once', () => {
  const setItem = vi.spyOn(Storage.prototype, 'setItem')
  const { result } = renderHook(() => useSmartState('', { persist: true, storageKey: KEY, writeDebounce: 300 }))
  for (const text of ['a', 'ab', 'abc']) {
    act(() => result.current[1](text))
    act(() => vi.advanceTimersByTime(200))
  }
  expect(localStorage.getItem(KEY)).toBeNull()
  act(() => vi.advanceTimersByTime(99))
  expect(localStorage.getItem(KEY)).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(localStorage.getItem(KEY)).toBe('"abc"')
  expect(setItem).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('a shorter writeDebounce set later is honoured by the pending write', () => {
  const { result, rerender } = renderHook(
    ({ debounce }: { debounce: number }) => useSmartState('', { persist: true, storageKey: KEY, writeDebounce: debounce }),
    { initialProps: { debounce: 1000 } }
  )
  act(() => result.current[1]('a'))
  rerender({ debounce: 100 })
  act(() => result.current[1]('b'))
  act(() => vi.advanceTimersByTime(100))
  expect(localStorage.getItem(KEY)).toBe('"b"')
})

it('every write renews the ttl, and the value expires ttl ms after the last one', () => {
  const { result } = renderHook(() => useSmartState(0, { persist: true, storageKey: KEY, ttl: 1000 }))
  for (let i = 1; i <= 5; i++) {
    act(() => result.current[1](i))
    act(() => vi.advanceTimersByTime(600))
  }
  expect(result.current[0]).toBe(5)
  act(() => vi.advanceTimersByTime(400))
  expect(result.current[0]).toBe(5)
  act(() => vi.advanceTimersByTime(2))
  expect(result.current[0]).toBe(0)
})
