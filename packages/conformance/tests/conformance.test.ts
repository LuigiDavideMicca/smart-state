// One behaviour suite, run against every adapter of the family. What is
// written here is the contract: a React, Vue, Solid, Svelte or vanilla store
// behaves the same and reads what the others write.
import {
  cookieStorage,
  readSmartCookie,
  type StandardSchemaV1
} from '@smart-state/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fixtures from '../../core/tests/fixtures/envelopes.json'
import { adapters } from './adapters'

let counter = 0
/** A fresh key per test: keyed stores live in module state, shared across tests. */
const freshKey = (): string => `conformance-${++counter}`

const numberSchema: StandardSchemaV1<unknown, number> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) => (typeof value === 'number' ? { value } : { issues: [{ message: 'expected a number' }] })
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0]?.trim()
    if (name) document.cookie = `${name}=; expires=${new Date(0).toUTCString()}; path=/`
  }
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe.each(adapters)('$name', (adapter) => {
  describe('byte-level envelope fixtures', () => {
    it.each(fixtures)('writes $name', async ({ options, value, raw }) => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
      vi.setSystemTime(0)
      const key = freshKey()
      const state = adapter.mount<unknown>('initial', { persist: true, storageKey: key, ...options })
      await state.set(value)
      expect(localStorage.getItem(key)).toBe(raw)
      await state.unmount()
    })

    it.each(fixtures)('reads $name', async ({ options, value, raw }) => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
      vi.setSystemTime(0)
      const key = freshKey()
      localStorage.setItem(key, raw)
      const state = adapter.mount<unknown>('initial', { persist: true, storageKey: key, ...options })
      await state.settle()
      expect(state.get()).toEqual(value)
      await state.unmount()
    })
  })

  it('persists a value and reads it back after unmounting', async () => {
    const key = freshKey()
    const first = adapter.mount(0, { persist: true, storageKey: key })
    await first.set(5)
    expect(localStorage.getItem(key)).toBe('5')
    await first.unmount()
    const second = adapter.mount(0, { persist: true, storageKey: key })
    expect(second.get()).toBe(5)
    await second.set((n) => n + 1)
    expect(second.get()).toBe(6)
    await second.unmount()
  })

  it('stays in memory without persist', async () => {
    const state = adapter.mount('a', {})
    await state.set('b')
    expect(state.get()).toBe('b')
    expect(localStorage.length).toBe(0)
    await state.unmount()
  })

  it('reset persists the initial value; clear removes the entry', async () => {
    const key = freshKey()
    const state = adapter.mount('a', { persist: true, storageKey: key })
    await state.set('b')
    await state.reset()
    expect(state.get()).toBe('a')
    expect(localStorage.getItem(key)).toBe('"a"')
    await state.set('c')
    await state.clear()
    expect(state.get()).toBe('a')
    expect(localStorage.getItem(key)).toBeNull()
    await state.unmount()
  })

  it('expires a value after its ttl, in memory too', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(1_000)
    const key = freshKey()
    const state = adapter.mount('initial', { persist: true, storageKey: key, ttl: 500 })
    await state.set('fresh')
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ __vss: 1, value: '"fresh"', expires: 1_500 })
    await vi.advanceTimersByTimeAsync(501)
    await state.settle()
    expect(state.get()).toBe('initial')
    await state.unmount()
  })

  it('ignores an expired entry on read', async () => {
    const key = freshKey()
    localStorage.setItem(key, JSON.stringify({ __vss: 1, value: '"stale"', expires: Date.now() - 1 }))
    const state = adapter.mount('initial', { persist: true, storageKey: key, ttl: 1_000 })
    await state.settle()
    expect(state.get()).toBe('initial')
    await state.unmount()
  })

  it('migrates an older version and stores the upgraded shape', async () => {
    const key = freshKey()
    localStorage.setItem(key, JSON.stringify({ __vss: 1, value: JSON.stringify({ name: 'Ada' }), v: 1 }))
    const migrate = vi.fn((old: unknown) => ({ first: (old as { name: string }).name }))
    const state = adapter.mount({ first: '' }, { persist: true, storageKey: key, version: 2, migrate })
    await state.settle()
    expect(state.get()).toEqual({ first: 'Ada' })
    expect(migrate).toHaveBeenCalledWith({ name: 'Ada' }, 1)
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ __vss: 1, value: '{"first":"Ada"}', v: 2 })
    await state.unmount()
  })

  it('never downgrades a value from a newer version: initial value, onError, storage kept', async () => {
    const key = freshKey()
    const newer = JSON.stringify({ __vss: 1, value: '"from-the-future"', v: 3 })
    localStorage.setItem(key, newer)
    const onError = vi.fn()
    const migrate = vi.fn()
    const state = adapter.mount('initial', { persist: true, storageKey: key, version: 2, migrate, onError })
    await state.settle()
    expect(state.get()).toBe('initial')
    expect(migrate).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('newer') }), 'read')
    expect(localStorage.getItem(key)).toBe(newer)
    await state.unmount()
  })

  it('falls back to the initial value when the schema rejects the stored one', async () => {
    const key = freshKey()
    localStorage.setItem(key, '"not a number"')
    const onError = vi.fn()
    const state = adapter.mount(7, { persist: true, storageKey: key, schema: numberSchema, onError })
    await state.settle()
    expect(state.get()).toBe(7)
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('expected a number') }),
      'read'
    )
    await state.unmount()
  })

  it('follows another tab through the storage event', async () => {
    const key = freshKey()
    const state = adapter.mount('a', { persist: true, storageKey: key, syncTabs: true })
    await state.settle()
    localStorage.setItem(key, '"from-another-tab"')
    window.dispatchEvent(
      new StorageEvent('storage', { key, newValue: '"from-another-tab"', storageArea: localStorage })
    )
    await state.settle()
    expect(state.get()).toBe('from-another-tab')
    await state.unmount()
  })

  it('follows another tab through a BroadcastChannel', async () => {
    const key = freshKey()
    const state = adapter.mount('a', { persist: true, storageKey: key, syncTabs: 'broadcast' })
    await state.settle()
    const otherTab = new BroadcastChannel(`vss:${key}`)
    const heard: unknown[] = []
    otherTab.onmessage = (event: MessageEvent) => heard.push(event.data)
    otherTab.postMessage('"broadcast"')
    await wait(30)
    await state.settle()
    expect(state.get()).toBe('broadcast')
    // and tells other tabs about its own writes
    await state.set('mine')
    await wait(30)
    expect(heard).toContain('"mine"')
    otherTab.close()
    await state.unmount()
  })

  it('debounces writes and flushes them on demand', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const key = freshKey()
    const state = adapter.mount('', { persist: true, storageKey: key, writeDebounce: 500 })
    await state.set('h')
    await state.set('he')
    expect(state.get()).toBe('he')
    expect(localStorage.getItem(key)).toBeNull()
    await state.flush()
    expect(localStorage.getItem(key)).toBe('"he"')
    await state.set('hey')
    await vi.advanceTimersByTimeAsync(500)
    expect(localStorage.getItem(key)).toBe('"hey"')
    await state.unmount()
  })

  it('shares one value between two users of a key', async () => {
    const key = freshKey()
    const a = adapter.mount(0, { persist: true, storageKey: key })
    const b = adapter.mount(0, { persist: true, storageKey: key })
    await a.set(41)
    await b.settle()
    expect(b.get()).toBe(41)
    await b.set((n) => n + 1)
    await a.settle()
    expect(a.get()).toBe(42)
    await a.unmount()
    await b.unmount()
  })

  it('lets go of a key when its last user leaves, and reads storage afresh next time', async () => {
    const key = freshKey()
    const first = adapter.mount('a', { persist: true, storageKey: key })
    await first.set('b')
    await first.unmount()
    // written while nobody used the key (another tab, devtools): no event here
    localStorage.setItem(key, '"written-meanwhile"')
    const second = adapter.mount('a', { persist: true, storageKey: key })
    await second.settle()
    expect(second.get()).toBe('written-meanwhile')
    await second.unmount()
  })

  it('writes a pending debounced value when its last user leaves', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const key = freshKey()
    const state = adapter.mount('', { persist: true, storageKey: key, writeDebounce: 10_000 })
    await state.set('typed')
    await state.unmount()
    expect(localStorage.getItem(key)).toBe('"typed"')
  })

  it('writes cookies the server reads with readSmartCookie', async () => {
    const key = freshKey()
    const storage = cookieStorage()
    const state = adapter.mount({ theme: 'light' }, { persist: true, storageKey: key, storage, version: 1 })
    await state.set({ theme: 'dark' })
    expect(document.cookie).toContain(`${key}=`)
    expect(readSmartCookie(document.cookie, key, { version: 1 })).toEqual({ theme: 'dark' })
    await state.unmount()
    const again = adapter.mount({ theme: 'light' }, { persist: true, storageKey: key, storage, version: 1 })
    expect(again.get()).toEqual({ theme: 'dark' })
    await again.unmount()
  })
})

describe('across adapters, in one tab', () => {
  it.each(adapters.flatMap((writer) => adapters.map((reader) => [writer.name, reader.name, writer, reader] as const)))(
    '%s writes, %s reads',
    async (_w, _r, writer, reader) => {
      const key = freshKey()
      const a = writer.mount({ n: 0 }, { persist: true, storageKey: key, version: 1 })
      await a.set({ n: 7 })
      await a.unmount()
      const b = reader.mount({ n: 0 }, { persist: true, storageKey: key, version: 1 })
      await b.settle()
      expect(b.get()).toEqual({ n: 7 })
      await b.unmount()
    }
  )

  it('every adapter mounted on one key follows a write from any of them, live', async () => {
    const key = freshKey()
    const mounted = adapters.map((adapter) => ({
      adapter,
      state: adapter.mount(0, { persist: true, storageKey: key })
    }))
    let next = 0
    for (const { state: writer } of mounted) {
      next += 1
      await writer.set(next)
      for (const { adapter, state } of mounted) {
        await state.settle()
        expect(state.get(), `${adapter.name} after write ${next}`).toBe(next)
      }
    }
    for (const { state } of mounted) await state.unmount()
  })
})
