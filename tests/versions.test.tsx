import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSmartState, type StandardSchemaV1 } from '../src/index'

let seq = 0
let KEY = ''

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  KEY = `v${seq++}`
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const numberSchema: StandardSchemaV1<unknown, number> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) => (typeof value === 'number' ? { value } : { issues: [{ message: 'expected number' }] })
  }
}

describe('schema failures', () => {
  it('reach onError on read, naming the issue, and fall back to the initial value', () => {
    localStorage.setItem(KEY, '"text"')
    const onError = vi.fn()
    const { result } = renderHook(() => useSmartState(7, { persist: true, storageKey: KEY, schema: numberSchema, onError }))
    expect(result.current[0]).toBe(7)
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('expected number') }), 'read')
  })

  it('reach onError for a broadcast message, keeping the current value', () => {
    let deliver: ((event: { data: unknown }) => void) | null = null
    vi.stubGlobal(
      'BroadcastChannel',
      class {
        set onmessage(fn: (event: { data: unknown }) => void) {
          deliver = fn
        }
        postMessage() {}
        close() {}
      }
    )
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSmartState(7, { persist: true, storageKey: KEY, schema: numberSchema, syncTabs: 'broadcast', onError })
    )
    act(() => deliver!({ data: '"bad"' }))
    expect(result.current[0]).toBe(7)
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'sync')
  })
})

describe('migrations', () => {
  it('write the migrated value back once, with the new version', () => {
    localStorage.setItem(KEY, JSON.stringify({ __vss: 1, value: '{"name":"anna"}', v: 1 }))
    const migrate = vi.fn((old: unknown) => ({ fullName: (old as { name: string }).name }))
    const options = { persist: true as const, storageKey: KEY, version: 2, migrate }
    const first = renderHook(() => useSmartState({ fullName: '' }, options))
    expect(first.result.current[0]).toEqual({ fullName: 'anna' })
    expect(localStorage.getItem(KEY)).toBe('{"__vss":1,"value":"{\\"fullName\\":\\"anna\\"}","v":2}')
    first.unmount()
    renderHook(() => useSmartState({ fullName: '' }, { ...options, storageKey: KEY }))
    expect(migrate).toHaveBeenCalledOnce()
  })

  it('keep the expiry of the migrated entry', () => {
    const expires = Date.now() + 60_000
    localStorage.setItem(KEY, JSON.stringify({ __vss: 1, value: '1', v: 1, expires }))
    renderHook(() =>
      useSmartState(0, { persist: true, storageKey: KEY, version: 2, ttl: 120_000, migrate: (old) => (old as number) + 1 })
    )
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ __vss: 1, value: '2', v: 2, expires })
  })

  it('a stored version newer than the app is not migrated, is reported and stays in storage until a set', () => {
    const newer = JSON.stringify({ __vss: 1, value: '"from-the-future"', v: 3 })
    localStorage.setItem(KEY, newer)
    const migrate = vi.fn(() => 'migrated')
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSmartState('init', { persist: true, storageKey: KEY, version: 2, migrate, onError })
    )
    expect(result.current[0]).toBe('init')
    expect(migrate).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('newer') }), 'read')
    expect(localStorage.getItem(KEY)).toBe(newer)
    act(() => result.current[1]('mine'))
    expect(localStorage.getItem(KEY)).toBe('{"__vss":1,"value":"\\"mine\\"","v":2}')
  })
})
