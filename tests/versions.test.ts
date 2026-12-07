import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useState } from '../src/useState'
import { readSmartCookie } from '../src/cookieStorage'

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

describe('a value stored by a newer version', () => {
  it('a value stored by a newer version is not migrated, reported, and kept in storage', async () => {
    const stored = JSON.stringify({ __vss: 1, value: '{"shape":"new"}', v: 3 })
    localStorage.setItem('nv1', stored)
    const migrate = vi.fn((v: unknown) => v as { shape: string })
    const onError = vi.fn()
    const [state, set] = useState(
      { shape: 'initial' },
      { persist: true, storageKey: 'nv1', version: 2, migrate, onError }
    )
    expect(migrate).not.toHaveBeenCalled()
    expect(state.value).toEqual({ shape: 'initial' })
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'read')
    await nextTick()
    expect(localStorage.getItem('nv1')).toBe(stored)
    // until the user sets a value
    set({ shape: 'mine' })
    await nextTick()
    expect(JSON.parse(localStorage.getItem('nv1')!)).toEqual({ __vss: 1, value: '{"shape":"mine"}', v: 2 })
  })

  it('a value from another tab stored by a newer version is reported and not applied', () => {
    const onError = vi.fn()
    const migrate = vi.fn((v: unknown) => v as number)
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState(0, { persist: true, storageKey: 'nv2', version: 1, migrate, onError, syncTabs: true })
    )!
    const raw = JSON.stringify({ __vss: 1, value: '9', v: 2 })
    localStorage.setItem('nv2', raw)
    window.dispatchEvent(new StorageEvent('storage', { key: 'nv2', newValue: raw, storageArea: localStorage }))
    expect(migrate).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'sync')
    expect(state.value).toBe(0)
    expect(localStorage.getItem('nv2')).toBe(raw)
    scope.stop()
  })

  it('readSmartCookie returns undefined for a value stored by a newer version', () => {
    const migrate = vi.fn((v: unknown) => v as number)
    const header = `n=${encodeURIComponent(JSON.stringify({ __vss: 1, value: '9', v: 3 }))}`
    expect(readSmartCookie(header, 'n', { version: 2, migrate })).toBeUndefined()
    expect(migrate).not.toHaveBeenCalled()
  })
})
