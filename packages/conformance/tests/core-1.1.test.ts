// What 1.1 fixed and added in the core, one test per behaviour.
import 'fake-indexeddb/auto'
import {
  clearSmartStates, cookieStorage, configureSmartState, createSmartState, declareSmartState, fallbackStorage,
  getSmartState, loadSmartState, memoryStorage, omit, pauseSmartStates, pick, resumeSmartStates, setSmartState,
  shallowEqual, smartStateKeys, subscribeSmartState, type AsyncStorageLike
} from '@smart-state/core'
import { compressed } from '@smart-state/core/compress'
import { deriveKey, encrypted } from '@smart-state/core/crypto'
import { keyedState, withHistory } from '@smart-state/core/history'
import { indexedDBStorage } from '@smart-state/core/idb'
import { peekSmartState, resetStores, smartStore } from '@smart-state/core/internal'
import { bare, readSmartUrl, urlChanged, urlStorage } from '@smart-state/core/url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let counter = 0
const freshKey = (): string => `v11-${++counter}`
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const slow = (seed: Record<string, string> = {}, ms = 10) => {
  const map = new Map(Object.entries(seed))
  const later = async <R,>(run: () => R): Promise<R> => (await wait(ms), run())
  const storage: AsyncStorageLike = {
    getItem: (k) => later(() => map.get(k) ?? null),
    setItem: (k, v) => later(() => void map.set(k, v)),
    removeItem: (k) => later(() => void map.delete(k))
  }
  return { map, storage }
}
const envelope = (value: unknown, expires?: number, v?: number): string =>
  JSON.stringify({ __vss: 1, value: JSON.stringify(value), ...(expires ? { expires } : {}), ...(v ? { v } : {}) })
const rejections: unknown[] = []
const onRejection = (reason: unknown): void => void rejections.push(reason)

beforeEach(() => {
  resetStores()
  localStorage.clear()
  sessionStorage.clear()
  rejections.length = 0
  process.on('unhandledRejection', onRejection)
})
afterEach(() => {
  process.off('unhandledRejection', onRejection)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('async storage loses nothing', () => {
  it('an updater set before the stored value arrives runs on the stored value', async () => {
    const key = freshKey()
    const { storage, map } = slow({ [key]: '41' })
    const state = createSmartState(0, { persist: true, storageKey: key, storage })
    state.get()
    state.set((n) => n + 1)
    expect(state.get()).toBe(1)
    await state.whenHydrated()
    await state.flush()
    expect(state.get()).toBe(42)
    expect(map.get(key)).toBe('42')
    state.destroy()
  })

  it('nothing is written before the read when only updaters ran', async () => {
    const key = freshKey()
    const { storage, map } = slow({ [key]: '41' })
    const set = vi.spyOn(storage, 'setItem')
    const state = createSmartState(0, { persist: true, storageKey: key, storage })
    state.set((n) => n + 1)
    state.set((n) => n * 2)
    await state.flush()
    expect(set.mock.calls).toEqual([[key, '84']])
    expect(map.get(key)).toBe('84')
    state.destroy()
  })

  it('a plain set after an early updater wins', async () => {
    const key = freshKey()
    const { storage, map } = slow({ [key]: '41' })
    const state = createSmartState(0, { persist: true, storageKey: key, storage })
    state.set((n) => n + 1)
    state.set(7)
    await state.whenHydrated()
    await state.flush()
    expect(state.get()).toBe(7)
    expect(map.get(key)).toBe('7')
    state.destroy()
  })

  it('an early updater is kept when the read fails', async () => {
    const key = freshKey()
    const { storage, map } = slow()
    storage.getItem = async () => { await wait(5); throw new Error('locked') }
    const state = createSmartState(0, { persist: true, storageKey: key, storage, onError: () => {} })
    state.set((n) => n + 1)
    await state.flush()
    expect(state.get()).toBe(1)
    expect(map.get(key)).toBe('1')
    state.destroy()
  })

  it('a by-key updater on a freed key works on the stored value', async () => {
    const key = freshKey()
    const { storage, map } = slow()
    const state = createSmartState(0, { persist: true, storageKey: key, storage })
    state.set(41)
    await state.flush()
    state.destroy()
    await wait(30)
    expect(peekSmartState(key)).toBeUndefined()
    setSmartState<number>(key, (n) => n + 1)
    await wait(60)
    expect(map.get(key)).toBe('42')
    expect(await loadSmartState(key)).toBe(42)
    await wait(30)
    expect(peekSmartState(key)).toBeUndefined()
  })
})

describe('one state per storage and key', () => {
  it('two storages with one key are two states', async () => {
    const key = freshKey()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const cookie = createSmartState('c', { persist: true, storageKey: key, storage: cookieStorage() })
    const idb = createSmartState('i', { persist: true, storageKey: key, storage: indexedDBStorage() })
    const local = createSmartState('l', { persist: true, storageKey: key })
    idb.set('in idb')
    await idb.flush()
    expect([cookie.get(), idb.get(), local.get()]).toEqual(['c', 'in idb', 'l'])
    expect(document.cookie).not.toContain(key)
    ;[cookie, idb, local].forEach((s) => s.destroy())
  })

  it('localStorage passed as a custom storage is the default one', () => {
    const key = freshKey()
    const a = createSmartState(0, { persist: true, storageKey: key })
    const b = createSmartState(0, { persist: true, storageKey: key, storage: localStorage })
    a.set(3)
    expect(b.get()).toBe(3)
    a.destroy(); b.destroy()
  })

  it('by-key calls tell local and session apart', () => {
    const key = freshKey()
    const local = createSmartState('l', { persist: true, storageKey: key })
    const session = createSmartState('s', { persist: true, storageKey: key, storageType: 'session' })
    const heard: unknown[] = []
    const stop = subscribeSmartState(key, (v) => heard.push(v), { storageType: 'session' })
    session.set('s2')
    local.set('l2')
    expect(heard).toEqual(['s2'])
    expect(getSmartState(key)).toBe('l2')
    expect(getSmartState(key, { storageType: 'session' })).toBe('s2')
    stop(); local.destroy(); session.destroy()
  })

  it('a binding that makes its storage again each render keeps its state', () => {
    const key = freshKey()
    const options = () => ({ persist: true as const, storageKey: key, storage: memoryStorage() })
    const first = smartStore(0, options(), undefined, true)
    expect(smartStore(0, options(), first, true)).toBe(first)
  })
})

describe('indexedDB', () => {
  it('a second store name in the same database works', async () => {
    const a = indexedDBStorage({ dbName: 'two', storeName: 'a' })
    const b = indexedDBStorage({ dbName: 'two', storeName: 'b' })
    await a.setItem('k', 'A')
    await b.setItem('k', 'B')
    await a.setItem('k2', 'still open')
    expect([await a.getItem('k'), await b.getItem('k'), await a.getItem('k2')]).toEqual(['A', 'B', 'still open'])
  })

  it('a failed open is tried again', async () => {
    const storage = indexedDBStorage({ dbName: 'retry' })
    const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => { throw new Error('denied') })
    await expect(Promise.resolve(storage.getItem('k'))).rejects.toThrow('denied')
    open.mockRestore()
    await storage.setItem('k', 'v')
    expect(await storage.getItem('k')).toBe('v')
  })
})

describe('ttl', () => {
  it('setting the same value renews it, without a change', () => {
    vi.useFakeTimers()
    const key = freshKey()
    const state = createSmartState(false, { persist: true, storageKey: key, ttl: 100 })
    const listener = vi.fn()
    state.subscribe(listener)
    state.set(true)
    vi.advanceTimersByTime(80)
    state.set(true)
    vi.advanceTimersByTime(80)
    expect(state.get()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(50)
    expect(state.get()).toBe(false)
    state.destroy()
  })

  it('a read past the expiry tells the others and removes the entry', async () => {
    const key = freshKey()
    const onExpire = vi.fn()
    const state = createSmartState('init', { persist: true, storageKey: key, ttl: 1000, onExpire })
    const listener = vi.fn()
    state.subscribe(listener)
    state.set('v')
    listener.mockClear()
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now + 5000) // the timer has not fired
    expect(state.get()).toBe('init')
    expect(listener).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(listener).toHaveBeenCalledWith('init')
    expect(onExpire).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(key)).toBeNull()
    state.destroy()
  })

  it('a renewal from another tab changes nothing but the expiry', () => {
    const key = freshKey()
    const first = envelope({ n: 1 }, Date.now() + 1000)
    localStorage.setItem(key, first)
    const state = createSmartState({ n: 0 }, { persist: true, storageKey: key, ttl: 1000, syncTabs: true })
    const before = state.get()
    const listener = vi.fn()
    state.subscribe(listener)
    const renewed = envelope({ n: 1 }, Date.now() + 9000)
    localStorage.setItem(key, renewed)
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: renewed, storageArea: localStorage }))
    expect(state.get()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
    state.destroy()
  })

  it('the removal of an entry found expired goes through the queue and reports', async () => {
    const key = freshKey()
    const { storage } = slow({ [key]: envelope('old', Date.now() - 1) })
    storage.removeItem = () => Promise.reject(new Error('read-only'))
    const onError = vi.fn()
    const state = createSmartState('init', { persist: true, storageKey: key, storage, onError })
    await state.whenHydrated()
    await state.flush()
    await wait(5)
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'read-only' }), 'write')
    expect(rejections).toEqual([])
    state.destroy()
  })
})

describe('errors stay errors', () => {
  it('a mergeDefaults or onError that throws leaves no unhandled rejection', async () => {
    const key = freshKey()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { storage } = slow({ [key]: '{"a":1}' })
    storage.setItem = () => Promise.reject(new Error('full'))
    const state = createSmartState({ a: 0 }, {
      persist: true, storageKey: key, storage,
      mergeDefaults: () => { throw new Error('merge') },
      onError: () => { throw new Error('handler') }
    })
    await state.whenHydrated()
    state.set({ a: 2 })
    await state.flush()
    state.set({ a: 3 })
    await state.flush()
    await wait(5)
    expect(rejections).toEqual([])
    expect(state.get()).toEqual({ a: 3 })
    state.destroy()
  })

  it('persistent() tells a failed write and its recovery', () => {
    const key = freshKey()
    const storage = memoryStorage()
    const write = storage.setItem
    storage.setItem = () => { throw new Error('quota') }
    const state = createSmartState(0, { persist: true, storageKey: key, storage, onError: () => {} })
    expect(state.persistent()).toBe(true)
    state.set(1)
    expect(state.persistent()).toBe(false)
    storage.setItem = write
    state.set(2)
    expect(state.persistent()).toBe(true)
    state.destroy()
    expect(createSmartState(0).persistent()).toBe(false)
  })

  it('a value shaped like an envelope reads back as it was', () => {
    const key = freshKey()
    const value = { __vss: 1, value: '"mine"' }
    const state = createSmartState<unknown>(null, { persist: true, storageKey: key })
    state.set(value)
    state.destroy()
    expect(getSmartState(key)).toEqual(value)
  })
})

describe('tabs that write at once', () => {
  it('end on what storage holds', async () => {
    const key = freshKey()
    const state = createSmartState('', { persist: true, storageKey: key, syncTabs: 'broadcast' })
    const other = new BroadcastChannel(`vss:${key}`)
    state.set('mine') // the last write to land
    other.postMessage('"theirs"') // sent before it, heard after
    await wait(200)
    expect(localStorage.getItem(key)).toBe('"mine"')
    expect(state.get()).toBe('mine')
    other.close(); state.destroy()
  })
})

describe('writes', () => {
  it("writeDebounce: 'microtask' makes one write of a tick", async () => {
    const storage = memoryStorage()
    const set = vi.spyOn(storage, 'setItem')
    const state = createSmartState(0, { persist: true, storageKey: freshKey(), storage, writeDebounce: 'microtask' })
    for (let i = 1; i <= 5; i++) state.set(i)
    expect(set).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(set.mock.calls.map(([, v]) => v)).toEqual(['5'])
    state.destroy()
  })

  it('writeThrottle writes at once, then at most every n ms, the last value landing', () => {
    vi.useFakeTimers()
    const storage = memoryStorage()
    const set = vi.spyOn(storage, 'setItem')
    const state = createSmartState(0, { persist: true, storageKey: freshKey(), storage, writeThrottle: 100 })
    for (let i = 1; i <= 25; i++) { state.set(i); vi.advanceTimersByTime(10) }
    vi.advanceTimersByTime(200)
    const written = set.mock.calls.map(([, v]) => Number(v))
    expect(written[0]).toBe(1)
    expect(written[written.length - 1]).toBe(25)
    expect(written.length).toBeLessThanOrEqual(4)
    state.destroy()
  })
})

describe('pause and consent', () => {
  it('nothing is written while the page is paused, everything after', () => {
    const key = freshKey()
    pauseSmartStates()
    const state = createSmartState('a', { persist: true, storageKey: key })
    state.set('b')
    state.destroy()
    expect(localStorage.length).toBe(0)
    resumeSmartStates()
    expect(localStorage.getItem(key)).toBe('"b"')
  })

  it('one state can pause alone', () => {
    const key = freshKey()
    const state = createSmartState(0, { persist: true, storageKey: key })
    state.set(1)
    state.pause()
    state.set(2)
    expect(localStorage.getItem(key)).toBe('1')
    state.resume()
    expect(localStorage.getItem(key)).toBe('2')
    state.destroy()
  })
})

describe('pick and omit', () => {
  const initial = { theme: 'light', token: '', user: { name: '', email: 'none' } }
  it('omit leaves paths out and lays the rest over the defaults, at depth', () => {
    const key = freshKey()
    const options = { persist: true as const, storageKey: key, partialize: omit<typeof initial>('token', 'user.email') }
    const state = createSmartState(initial, options)
    state.set({ theme: 'dark', token: 'secret', user: { name: 'Ada', email: 'ada@x.y' } })
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ theme: 'dark', user: { name: 'Ada' } })
    state.destroy()
    expect(getSmartState(key)).toEqual({ theme: 'dark', token: '', user: { name: 'Ada', email: 'none' } })
  })
  it('pick keeps only paths', () => {
    expect(pick<typeof initial>('user.name', 'theme')({ theme: 'dark', token: 't', user: { name: 'A', email: 'e' } }))
      .toEqual({ theme: 'dark', user: { name: 'A' } })
  })
})

describe('page-wide', () => {
  it('a prefix goes before every stored key, and clearSmartStates takes all under it', () => {
    configureSmartState({ prefix: 'app:' })
    localStorage.setItem('app:from-last-visit', '1')
    localStorage.setItem('not-ours', '1')
    const state = createSmartState(0, { persist: true, storageKey: 'n' })
    state.set(1)
    expect(localStorage.getItem('app:n')).toBe('1')
    expect(getSmartState('n')).toBe(1)
    expect(smartStateKeys()).toContain('n')
    clearSmartStates()
    expect(state.get()).toBe(0)
    expect(Object.keys(localStorage)).toEqual(['not-ours'])
    state.destroy()
  })

  it('a declared key works by key before any state', () => {
    const key = freshKey()
    declareSmartState('en', { persist: true, storageKey: key })
    expect(getSmartState(key)).toBe('en')
    setSmartState(key, 'it')
    expect(localStorage.getItem(key)).toBe('"it"')
  })

  it('a shared onError hears states without their own', () => {
    const onError = vi.fn()
    configureSmartState({ onError })
    localStorage.setItem('bad', '{')
    expect(createSmartState(0, { persist: true, storageKey: 'bad' }).get()).toBe(0)
    expect(onError).toHaveBeenCalledWith(expect.anything(), 'read', 'bad')
  })
})

describe('select, equality, fallback', () => {
  it('select hears only its slice', () => {
    const state = createSmartState({ a: 1, b: 1 })
    const heard: unknown[] = []
    state.select(({ a }) => ({ a }), (slice) => heard.push(slice), shallowEqual)
    state.set({ a: 1, b: 2 })
    state.set({ a: 2, b: 2 })
    expect(heard).toEqual([{ a: 2 }])
  })
  it('fallbackStorage takes the first that works', () => {
    const storage = fallbackStorage(() => { throw new Error('blocked') }, () => localStorage)
    storage.setItem('fb', 'x')
    expect(localStorage.getItem('fb')).toBe('x')
  })
})

describe('migrations by step', () => {
  it('run in order from the stored version', () => {
    const key = freshKey()
    localStorage.setItem(key, envelope('Ada Lovelace', undefined, 1))
    const state = createSmartState<unknown>(null, {
      persist: true, storageKey: key, version: 3,
      migrate: { 2: (name: string) => ({ name }), 3: ({ name }: { name: string }) => ({ first: name.split(' ')[0] }) }
    })
    expect(state.get()).toEqual({ first: 'Ada' })
    expect(JSON.parse(localStorage.getItem(key)!).v).toBe(3)
    state.destroy()
  })
})

describe('encryption', () => {
  it('reads plaintext only when asked, and older keys', async () => {
    const [old, now] = await Promise.all([deriveKey('old', 's'), deriveKey('now', 's')])
    await expect(encrypted({ key: now }).read('"plain"')).rejects.toThrow('not an encrypted')
    expect(await encrypted({ key: now, acceptPlaintext: true }).read('"plain"')).toBe('plain')
    const stored = await encrypted({ key: old }).write('v')
    expect(await encrypted({ key: now, previousKeys: [old] }).read(stored)).toBe('v')
    await expect(encrypted({ key: now }).read(stored)).rejects.toThrow()
  })
})

describe('compression', () => {
  it('packs what is large, leaves what is small, reads both', async () => {
    const serializer = compressed<string>()
    const big = 'ciao è '.repeat(2000)
    const packed = await serializer.write(big)
    expect(packed.startsWith('gz1:')).toBe(true)
    expect(packed.length).toBeLessThan(big.length / 10)
    expect(await serializer.read(packed)).toBe(big)
    expect(await serializer.write('small')).toBe('"small"')
    expect(await serializer.read('"small"')).toBe('small')
  })
})

describe('the URL', () => {
  it('holds a state, follows back and forward, and reads on the server', () => {
    history.replaceState({ router: 1 }, '', '/?keep=1#top')
    const storage = urlStorage()
    const tab = createSmartState('home', { persist: true, storageKey: 'tab', storage, serializer: bare })
    tab.set('orders')
    expect(location.search).toBe('?keep=1&tab=orders')
    expect(location.hash).toBe('#top')
    expect(history.state).toEqual({ router: 1 })
    history.replaceState(null, '', '/?tab=bills')
    urlChanged()
    expect(tab.get()).toBe('bills')
    tab.clear()
    expect(location.search).toBe('')
    expect(readSmartUrl('/x?tab=orders', 'tab', { serializer: bare })).toBe('orders')
    expect(bare.read(bare.write('12') as string)).toBe('12')
    tab.destroy()
  })
})

describe('history', () => {
  it('undoes and redoes, groups typing and forgets the future on a new change', () => {
    vi.useFakeTimers()
    const state = createSmartState('', { persist: true, storageKey: 'doc' })
    const past = withHistory(keyedState<string>('doc'), { groupWithin: 100 })
    state.set('a'); state.set('ab')
    vi.advanceTimersByTime(500)
    state.set('abc')
    past.undo()
    expect(state.get()).toBe('ab')
    past.undo()
    expect([state.get(), past.canUndo(), past.canRedo()]).toEqual(['', false, true])
    past.redo()
    expect(state.get()).toBe('ab')
    state.set('x')
    expect(past.canRedo()).toBe(false)
    past.stop(); state.destroy()
  })
})

describe('React Native', () => {
  it('a window without events is no obstacle', () => {
    const add = window.addEventListener
    ;(window as unknown as Record<string, unknown>).addEventListener = undefined
    ;(globalThis as unknown as Record<symbol, { listening: boolean }>)[Symbol.for('@smart-state/core@1.1')]!.listening = false
    try {
      const state = createSmartState(0, { persist: true, storageKey: 'rn', storage: memoryStorage() })
      state.set(1)
      expect(state.get()).toBe(1)
      state.destroy()
    } finally {
      window.addEventListener = add
    }
  })
})
