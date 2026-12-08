import { createEffect, createRoot, sharedConfig } from 'solid-js'

const hydration = sharedConfig as { context?: unknown }
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSmartState, getSmartState, setSmartState, subscribeSmartState } from '../src/index'

let counter = 0
const freshKey = (): string => `solid-${++counter}`

beforeEach(() => localStorage.clear())
afterEach(() => {
  hydration.context = undefined
  vi.restoreAllMocks()
})

describe('createSmartState (solid)', () => {
  it('returns [accessor, setter, controls] and is reactive', () => {
    const key = freshKey()
    const seen: number[] = []
    const dispose = createRoot((dispose) => {
      const [count, setCount] = createSmartState(0, { persist: true, storageKey: key })
      createEffect(() => seen.push(count()))
      setCount(1)
      setCount((n) => n + 1)
      return dispose
    })
    expect(seen[seen.length - 1]).toBe(2)
    expect(localStorage.getItem(key)).toBe('2')
    dispose()
  })

  it('shares a key with the by-key functions and with another root', () => {
    const key = freshKey()
    createRoot((dispose) => {
      const [a] = createSmartState('x', { persist: true, storageKey: key })
      const [b, setB] = createRoot(() => createSmartState('x', { persist: true, storageKey: key }))
      const heard = vi.fn()
      const stop = subscribeSmartState<string>(key, heard)
      setB('y')
      expect(a()).toBe('y')
      expect(getSmartState(key)).toBe('y')
      setSmartState(key, 'z')
      expect(b()).toBe('z')
      expect(heard).toHaveBeenLastCalledWith('z')
      stop()
      dispose()
    })
  })

  it('unsubscribes when its owner is disposed', () => {
    const key = freshKey()
    let read: () => string = () => ''
    createRoot((dispose) => {
      read = createSmartState('a', { persist: true, storageKey: key })[0]
      dispose()
    })
    // freed: a value written meanwhile is read afresh, not served from memory
    localStorage.setItem(key, '"later"')
    expect(read()).toBe('later')
  })

  it('renders the initial value while hydrating, then switches to the stored one once mounted', async () => {
    const key = freshKey()
    localStorage.setItem(key, '5')
    const seen: number[] = []
    let count: () => number = () => -1
    createRoot(() => {
      hydration.context = { id: '', count: 0 }
      count = createSmartState(0, { persist: true, storageKey: key })[0]
      seen.push(count())
      hydration.context = undefined
      createEffect(() => seen.push(count()))
    })
    await Promise.resolve()
    expect(seen[0]).toBe(0)
    expect(count()).toBe(5)
  })

  it('works outside any owner, without warnings', () => {
    const warn = vi.spyOn(console, 'warn')
    const [value, set] = createSmartState(1)
    set(2)
    expect(value()).toBe(2)
    expect(warn).not.toHaveBeenCalled()
  })
})
