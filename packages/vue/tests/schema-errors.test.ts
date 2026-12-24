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

const numberSchema: StandardSchemaV1<unknown, number> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      typeof value === 'number' ? { value } : { issues: [{ message: 'expected a number' }] }
  }
}

describe('schema failures', () => {
  it('are reported through onError when reading, and fall back to the initial value', () => {
    localStorage.setItem('sc1', '"text"')
    const onError = vi.fn()
    const [state] = useState(1, { persist: true, storageKey: 'sc1', schema: numberSchema, onError })
    expect(state.value).toBe(1)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'read')
    expect(String(onError.mock.calls[0]![0])).toContain('expected a number')
  })

  it('are reported as sync failures for values from another tab', () => {
    const onError = vi.fn()
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState(1, { persist: true, storageKey: 'sc2', schema: numberSchema, onError, syncTabs: true })
    )!
    state.value = 4
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'sc2', newValue: '"text"', storageArea: localStorage })
    )
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'sync')
    // an invalid value from another tab is reported and the state stays as it was
    expect(state.value).toBe(4)
    scope.stop()
  })
})

