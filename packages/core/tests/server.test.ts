// On the server (no window): stores are plain in-memory values, never shared.
import { describe, expect, it } from 'bun:test'
import { cookieStorage, createSmartState, getSmartState, setSmartState, subscribeSmartState } from '../src/index'

describe('core on the server', () => {
  it('has no window here', () => {
    expect(typeof window).toBe('undefined')
  })

  it('createSmartState starts from the initial value and shares nothing between requests', () => {
    const options = { persist: true, storageKey: 'server', ttl: 1000, syncTabs: 'broadcast' } as const
    const first = createSmartState(() => ({ n: 1 }), options)
    first.set({ n: 2 })
    expect(first.get()).toEqual({ n: 2 })
    expect(createSmartState(() => ({ n: 1 }), options).get()).toEqual({ n: 1 })
  })

  it('by-key functions are no-ops', () => {
    setSmartState('server', 5)
    expect(getSmartState('server')).toBeUndefined()
    const stop = subscribeSmartState('server', () => {})
    stop()
  })

  it('cookieStorage reads null and writes nothing', () => {
    const storage = cookieStorage({ days: 1 })
    expect(storage.getItem('a')).toBeNull()
    storage.setItem('a', '1')
    storage.removeItem('a')
    expect(cookieStorage({ days: 1 })).toBe(storage)
  })
})

describe('hydration on the server', () => {
  it('hydrated is false on the server and rehydrate resolves', async () => {
    const state = createSmartState('initial', { persist: true, storageKey: 'server-hydration' })
    expect(state.hydrated()).toBe(false)
    await state.rehydrate()
    expect(state.get()).toBe('initial')
    expect(state.hydrated()).toBe(false)
  })
})

describe('indexedDBStorage on the server', () => {
  it('idb on the server is inert', async () => {
    const { indexedDBStorage } = await import('../src/idb')
    const storage = indexedDBStorage()
    expect(await storage.getItem('k')).toBeNull()
    await storage.setItem('k', 'v')
    expect(await storage.getItem('k')).toBeNull()
  })
})
