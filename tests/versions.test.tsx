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
