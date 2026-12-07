import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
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

describe('migrations', () => {
  it('a migrated value is written back with the new version, once', async () => {
    localStorage.setItem('mg1', JSON.stringify({ __vss: 1, value: '"old"', v: 1 }))
    const migrate = vi.fn((value: unknown) => `${value as string}-migrated`)
    const [state] = useState('', { persist: true, storageKey: 'mg1', version: 2, migrate })
    expect(state.value).toBe('old-migrated')
    expect(JSON.parse(localStorage.getItem('mg1')!)).toEqual({ __vss: 1, value: '"old-migrated"', v: 2 })
    const [again] = useState('', { persist: true, storageKey: 'mg1', version: 2, migrate })
    expect(again.value).toBe('old-migrated')
    expect(migrate).toHaveBeenCalledTimes(1)
  })

  it('writing a migrated value back keeps its expiry', () => {
    const expires = Date.now() + 60_000
    localStorage.setItem('mg2', JSON.stringify({ __vss: 1, value: '1', v: 1, expires }))
    useState(0, { persist: true, storageKey: 'mg2', version: 2, ttl: 1000, migrate: (v) => (v as number) + 1 })
    expect(JSON.parse(localStorage.getItem('mg2')!)).toEqual({ __vss: 1, value: '2', v: 2, expires })
  })
})
