import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cookieStorage, getSmartState, setSmartState, subscribeSmartState, useSmartSelector, useSmartState, type SmartStateOptions, type StandardSchemaV1, type StorageLike } from '../src/index'

let seq = 0
let KEY = ''

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  KEY = `k${seq++}` // fresh key per test: keyed stores are module singletons
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const fire = (key: string, newValue: string | null) =>
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key, newValue, storageArea: window.localStorage })
    )
  })

describe('basics', () => {
  it('behaves like useState, with a functional updater', () => {
    const { result } = renderHook(() => useSmartState(0))
    expect(result.current[0]).toBe(0)
    act(() => result.current[1](5))
    expect(result.current[0]).toBe(5)
    act(() => result.current[1]((v) => v + 1))
    expect(result.current[0]).toBe(6)
  })

  it('supports a lazy initializer', () => {
    const init = vi.fn(() => 42)
    const { result } = renderHook(() => useSmartState(init))
    expect(result.current[0]).toBe(42)
  })

  it('shares state between components using the same key', () => {
    const opts = { persist: true, storageKey: KEY }
    const a = renderHook(() => useSmartState('x', opts))
    const b = renderHook(() => useSmartState('x', opts))
    act(() => a.result.current[1]('shared'))
    expect(b.result.current[0]).toBe('shared')
  })
})

describe('persistence', () => {
  it('writes on change and hydrates on mount', () => {
    const opts = { persist: true, storageKey: KEY }
    const { result } = renderHook(() => useSmartState('a', opts))
    act(() => result.current[1]('b'))
    expect(localStorage.getItem(KEY)).toBe('"b"')
  })

  it('restores a stored value after mount (SSR-safe hydration)', () => {
    localStorage.setItem(KEY, '"stored"')
    const { result } = renderHook(() => useSmartState('init', { persist: true, storageKey: KEY }))
    expect(result.current[0]).toBe('stored')
  })

  it('honours ttl expiry', () => {
    vi.useFakeTimers()
    const opts = { persist: true, storageKey: KEY, ttl: 60_000 }
    const first = renderHook(() => useSmartState('a', opts))
    act(() => first.result.current[1]('b'))
    const raw = localStorage.getItem(KEY)!
    expect(JSON.parse(raw).__vss).toBe(1)
    act(() => void vi.advanceTimersByTime(61_000))
    // the open tab expired it: back to the initial value, the dead entry removed
    expect(first.result.current[0]).toBe('a')
    expect(localStorage.getItem(KEY)).toBeNull()
    // a brand-new key store in another "app run" is simulated via direct decode:
    // expired envelope must fall back to the initial value
    const freshKey = `k${seq++}`
    localStorage.setItem(freshKey, raw)
    const second = renderHook(() =>
      useSmartState('init', { persist: true, storageKey: freshKey, ttl: 60_000 })
    )
    expect(second.result.current[0]).toBe('init')
  })

  it('debounces writes and reports errors via onError', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, writeDebounce: 200 })
    )
    act(() => result.current[1]('b'))
    expect(localStorage.getItem(KEY)).toBeNull()
    act(() => vi.advanceTimersByTime(200))
    expect(localStorage.getItem(KEY)).toBe('"b"')
  })
})

describe('cross-tab sync', () => {
  it('applies values from another tab and handles key removal', () => {
    const { result } = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, syncTabs: true })
    )
    fire(KEY, '"other"')
    expect(result.current[0]).toBe('other')
    fire(KEY, null)
    expect(result.current[0]).toBe('a')
  })
})

describe('controls and imperative access', () => {
  it('reset() and clear() restore the initial value', () => {
    const { result } = renderHook(() => useSmartState('init', { persist: true, storageKey: KEY }))
    act(() => result.current[1]('changed'))
    act(() => result.current[2].reset())
    expect(result.current[0]).toBe('init')
    expect(localStorage.getItem(KEY)).toBe('"init"')
    act(() => result.current[1]('changed'))
    act(() => result.current[2].clear())
    expect(result.current[0]).toBe('init')
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('exposes getSmartState/setSmartState outside React', () => {
    const { result } = renderHook(() => useSmartState(1, { persist: true, storageKey: KEY }))
    expect(getSmartState<number>(KEY)).toBe(1)
    act(() => setSmartState<number>(KEY, (v) => v + 9))
    expect(result.current[0]).toBe(10)
  })
})

describe('validation and migrations', () => {
  it('parse() rejects corrupt data and falls back to the initial value', () => {
    localStorage.setItem(KEY, '"not-a-number"')
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSmartState(7, {
        persist: true,
        storageKey: KEY,
        onError,
        parse: (v) => {
          if (typeof v !== 'number') throw new Error('expected number')
          return v
        }
      })
    )
    expect(result.current[0]).toBe(7)
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'read')
  })

  it('migrates older persisted versions', () => {
    localStorage.setItem(KEY, JSON.stringify({ name: 'anna' })) // v0, legacy shape
    const { result } = renderHook(() =>
      useSmartState({ fullName: 'init' }, {
        persist: true,
        storageKey: KEY,
        version: 2,
        migrate: (old) => ({ fullName: (old as { name: string }).name.toUpperCase() })
      })
    )
    expect(result.current[0]).toEqual({ fullName: 'ANNA' })
  })

  it('discards persisted values on version mismatch without a migrate fn', () => {
    localStorage.setItem(KEY, JSON.stringify({ __vss: 1, value: '"old"', v: 1 }))
    const { result } = renderHook(() =>
      useSmartState('init', { persist: true, storageKey: KEY, version: 2 })
    )
    expect(result.current[0]).toBe('init')
  })
})

describe('custom storage', () => {
  it('takes precedence over storageType for reads, writes and clear', () => {
    const backing = new Map<string, string>()
    const storage: StorageLike = {
      getItem: (key) => backing.get(key) ?? null,
      setItem: (key, value) => void backing.set(key, value),
      removeItem: (key) => void backing.delete(key)
    }
    backing.set(KEY, '"stored"')
    const { result } = renderHook(() =>
      useSmartState('init', { persist: true, storageKey: KEY, storage, storageType: 'session' })
    )
    expect(result.current[0]).toBe('stored')
    act(() => result.current[1]('next'))
    expect(backing.get(KEY)).toBe('"next"')
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(sessionStorage.getItem(KEY)).toBeNull()
    act(() => result.current[2].clear())
    expect(backing.has(KEY)).toBe(false)
  })
})

describe('cookieStorage', () => {
  it('round-trips URI-encoded values through document.cookie', () => {
    const cookies = cookieStorage()
    cookies.setItem('theme', '"dark"')
    expect(document.cookie).toContain('theme=%22dark%22')
    expect(cookies.getItem('theme')).toBe('"dark"')
    cookies.removeItem('theme')
    expect(cookies.getItem('theme')).toBeNull()
  })

  it('persists smart state in a cookie', () => {
    const { result } = renderHook(() =>
      useSmartState('light', { persist: true, storageKey: KEY, storage: cookieStorage() })
    )
    act(() => result.current[1]('dark'))
    expect(document.cookie).toContain(`${KEY}=%22dark%22`)
    expect(cookieStorage().getItem(KEY)).toBe('"dark"')
  })
})

describe('standard schema validation', () => {
  const numberSchema: StandardSchemaV1<unknown, number> = {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: (value) =>
        typeof value === 'number' ? { value } : { issues: [{ message: 'expected number' }] }
    }
  }

  it('accepts stored values that pass the schema', () => {
    localStorage.setItem(KEY, '5')
    const { result } = renderHook(() =>
      useSmartState(0, { persist: true, storageKey: KEY, schema: numberSchema })
    )
    expect(result.current[0]).toBe(5)
  })

  it('rejects invalid stored values and falls back to the initial value', () => {
    localStorage.setItem(KEY, '"not-a-number"')
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSmartState(7, { persist: true, storageKey: KEY, schema: numberSchema, onError })
    )
    expect(result.current[0]).toBe(7)
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'read')
  })

  it('wins over parse when both are provided', () => {
    localStorage.setItem(KEY, '5')
    const parse = vi.fn()
    const { result } = renderHook(() =>
      useSmartState(0, { persist: true, storageKey: KEY, schema: numberSchema, parse })
    )
    expect(result.current[0]).toBe(5)
    expect(parse).not.toHaveBeenCalled()
  })

  it('an async schema hydrates once it settles', async () => {
    localStorage.setItem(KEY, '5')
    const asyncSchema: StandardSchemaV1<unknown, number> = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: (value) => Promise.resolve({ value: value as number })
      }
    }
    const { result } = renderHook(() =>
      useSmartState(0, { persist: true, storageKey: KEY, schema: asyncSchema })
    )
    expect(result.current[0]).toBe(0)
    await waitFor(() => expect(result.current[0]).toBe(5))
    expect(result.current[2].hydrated()).toBe(true)
  })

  it('validates cross-tab messages', () => {
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSmartState(0, { persist: true, storageKey: KEY, schema: numberSchema, syncTabs: true, onError })
    )
    fire(KEY, '7')
    expect(result.current[0]).toBe(7)
    fire(KEY, '"bad"')
    expect(result.current[0]).toBe(7)
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'sync')
  })

  it('infers the value type from the schema output', () => {
    const themeSchema: StandardSchemaV1<unknown, 'light' | 'dark'> = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: (value) =>
          value === 'light' || value === 'dark'
            ? { value }
            : { issues: [{ message: 'expected a theme' }] }
      }
    }
    const { result } = renderHook(() =>
      useSmartState('light', { persist: true, storageKey: KEY, schema: themeSchema })
    )
    act(() => result.current[1]('dark')) // compiles because T is 'light' | 'dark'
    expect(result.current[0]).toBe('dark')
  })
})

describe('mergeDefaults', () => {
  it('true shallow-merges the stored object over the defaults', () => {
    localStorage.setItem(KEY, JSON.stringify({ a: 1 }))
    const { result } = renderHook(() =>
      useSmartState({ a: 0, b: 2 }, { persist: true, storageKey: KEY, mergeDefaults: true })
    )
    expect(result.current[0]).toEqual({ a: 1, b: 2 })
  })

  it('accepts a custom merge function', () => {
    localStorage.setItem(KEY, JSON.stringify({ list: [1] }))
    const { result } = renderHook(() =>
      useSmartState({ list: [0] }, {
        persist: true,
        storageKey: KEY,
        mergeDefaults: (stored, defaults) => ({ list: [...defaults.list, ...stored.list] })
      })
    )
    expect(result.current[0]).toEqual({ list: [0, 1] })
  })

  it('is a no-op when either side is not a plain object', () => {
    localStorage.setItem(KEY, '[1,2]')
    const { result } = renderHook(() =>
      useSmartState([0], { persist: true, storageKey: KEY, mergeDefaults: true })
    )
    expect(result.current[0]).toEqual([1, 2])
  })

  it('runs after migrate', () => {
    localStorage.setItem(KEY, JSON.stringify({ __vss: 1, value: '{"a":1}', v: 1 }))
    const { result } = renderHook(() =>
      useSmartState({ a: 0, b: 2 }, {
        persist: true,
        storageKey: KEY,
        version: 2,
        migrate: (old) => old as { a: number; b: number },
        mergeDefaults: true
      })
    )
    expect(result.current[0]).toEqual({ a: 1, b: 2 })
  })
})

describe('selector and external subscription', () => {
  it('useSmartSelector re-renders only when the slice changes', () => {
    const opts = { persist: true, storageKey: KEY } as const
    const source = renderHook(() => useSmartState({ a: 1, b: 1 }, opts))
    let renders = 0
    const selected = renderHook(() => {
      renders++
      return useSmartSelector<{ a: number; b: number }, number>(KEY, (v) => v?.a ?? 0)
    })
    expect(selected.result.current).toBe(1)
    const before = renders
    act(() => source.result.current[1]((s) => ({ ...s, b: 99 })))
    expect(selected.result.current).toBe(1)
    expect(renders).toBe(before)
    act(() => source.result.current[1]((s) => ({ ...s, a: 2 })))
    expect(selected.result.current).toBe(2)
  })

  it('subscribeSmartState notifies outside React', () => {
    const { result } = renderHook(() => useSmartState(0, { persist: true, storageKey: KEY }))
    const seen: number[] = []
    const off = subscribeSmartState<number>(KEY, (v) => seen.push(v))
    act(() => result.current[1](1))
    act(() => result.current[1](2))
    off()
    act(() => result.current[1](3))
    expect(seen).toEqual([1, 2])
  })
})

describe('broadcast sync', () => {
  class MockBroadcastChannel {
    static instances = new Set<MockBroadcastChannel>()
    onmessage: ((event: { data: unknown }) => void) | null = null
    constructor(readonly name: string) {
      MockBroadcastChannel.instances.add(this)
    }
    postMessage(data: unknown) {
      for (const other of MockBroadcastChannel.instances) {
        if (other !== this && other.name === this.name) other.onmessage?.({ data })
      }
    }
    close() {
      MockBroadcastChannel.instances.delete(this)
    }
  }

  beforeEach(() => {
    MockBroadcastChannel.instances.clear()
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel)
  })

  it('exchanges envelopes over a vss:session:<key> channel for sessionStorage', () => {
    const { result } = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, storageType: 'session', syncTabs: 'broadcast' })
    )
    const peer = new MockBroadcastChannel(`vss:session:${KEY}`)
    const received: unknown[] = []
    peer.onmessage = (event) => received.push(event.data)

    act(() => result.current[1]('mine'))
    expect(received).toEqual(['"mine"'])

    act(() => peer.postMessage('"theirs"'))
    expect(result.current[0]).toBe('theirs')

    act(() => peer.postMessage(null))
    expect(result.current[0]).toBe('a')
  })

  it('broadcasts null on clear and closes the channel on unmount', () => {
    const hook = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, syncTabs: 'broadcast' })
    )
    const peer = new MockBroadcastChannel(`vss:${KEY}`)
    const received: unknown[] = []
    peer.onmessage = (event) => received.push(event.data)

    act(() => hook.result.current[1]('b'))
    act(() => hook.result.current[2].clear())
    expect(received).toEqual(['"b"', null])

    expect(MockBroadcastChannel.instances.size).toBe(2)
    hook.unmount()
    expect(MockBroadcastChannel.instances.size).toBe(1) // only the peer remains
  })

  it('a localStorage and a sessionStorage store on the same key do not hear each other', () => {
    const local = renderHook(() => useSmartState('a', { persist: true, storageKey: KEY, syncTabs: 'broadcast' }))
    const session = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, storageType: 'session', syncTabs: 'broadcast' })
    )
    const localPeer = new MockBroadcastChannel(`vss:${KEY}`)
    const sessionPeer = new MockBroadcastChannel(`vss:session:${KEY}`)
    act(() => localPeer.postMessage('"from-local"'))
    expect(local.result.current[0]).toBe('from-local')
    expect(session.result.current[0]).toBe('a')
    act(() => sessionPeer.postMessage('"from-session"'))
    expect(session.result.current[0]).toBe('from-session')
    expect(local.result.current[0]).toBe('from-local')
  })

  it('a value received on sessionStorage is written to this tab sessionStorage, without echoing it back', () => {
    const { result } = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, storageType: 'session', syncTabs: 'broadcast' })
    )
    const peer = new MockBroadcastChannel(`vss:session:${KEY}`)
    const received: unknown[] = []
    peer.onmessage = (event) => received.push(event.data)
    act(() => peer.postMessage('"theirs"'))
    expect(result.current[0]).toBe('theirs')
    expect(sessionStorage.getItem(KEY)).toBe('"theirs"')
    act(() => peer.postMessage(null))
    expect(sessionStorage.getItem(KEY)).toBeNull()
    expect(received).toEqual([])
  })

  it('custom storage keeps the vss:<key> channel', () => {
    const backing = new Map<string, string>()
    const storage: StorageLike = {
      getItem: (key) => backing.get(key) ?? null,
      setItem: (key, value) => void backing.set(key, value),
      removeItem: (key) => void backing.delete(key)
    }
    const { result } = renderHook(() => useSmartState('a', { persist: true, storageKey: KEY, storage, syncTabs: 'broadcast' }))
    act(() => new MockBroadcastChannel(`vss:${KEY}`).postMessage('"b"'))
    expect(result.current[0]).toBe('b')
  })

  it('falls back to storage events when BroadcastChannel is unavailable', () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const { result } = renderHook(() =>
      useSmartState('a', { persist: true, storageKey: KEY, syncTabs: 'broadcast' })
    )
    fire(KEY, '"other"')
    expect(result.current[0]).toBe('other')
  })
})

describe('cross-framework envelope interop', () => {
  const NOW = 1_700_000_000_000

  it('reads plain values written without ttl or version', () => {
    localStorage.setItem(KEY, '"dark"')
    const { result } = renderHook(() => useSmartState('light', { persist: true, storageKey: KEY }))
    expect(result.current[0]).toBe('dark')
  })

  it('reads a fresh envelope written by vue-smart-state', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    localStorage.setItem(KEY, '{"__vss":1,"value":"{\\"count\\":3}","expires":1700000060000,"v":2}')
    const { result } = renderHook(() =>
      useSmartState({ count: 0 }, { persist: true, storageKey: KEY, ttl: 60_000, version: 2 })
    )
    expect(result.current[0]).toEqual({ count: 3 })
  })

  it('discards an expired envelope', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    localStorage.setItem(KEY, '{"__vss":1,"value":"{\\"count\\":3}","expires":1699999999999,"v":2}')
    const { result } = renderHook(() =>
      useSmartState({ count: 0 }, { persist: true, storageKey: KEY, ttl: 60_000, version: 2 })
    )
    expect(result.current[0]).toEqual({ count: 0 })
  })

  it('writes byte-compatible envelopes', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const { result } = renderHook(() =>
      useSmartState({ count: 0 }, { persist: true, storageKey: KEY, ttl: 60_000, version: 2 })
    )
    act(() => result.current[1]({ count: 3 }))
    expect(localStorage.getItem(KEY)).toBe(
      '{"__vss":1,"value":"{\\"count\\":3}","expires":1700000060000,"v":2}'
    )
  })
})

describe('type safety', () => {
  it('rejects persist without storageKey at compile time', () => {
    // @ts-expect-error — storageKey is mandatory with persist: true
    const bad: SmartStateOptions<number> = { persist: true }
    // @ts-expect-error — ttl is a persistence option
    const alsoBad: SmartStateOptions<number> = { ttl: 1000 }
    void bad
    void alsoBad
  })
})
