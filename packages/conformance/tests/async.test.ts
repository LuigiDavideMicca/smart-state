// Async storage (IndexedDB, AsyncStorage, localForage…): the value arrives
// after a tick, writes queue in order, and a user's set made before the
// stored value arrives wins over it.
import { createSmartState, type AsyncStorageLike, type Serializer } from '@smart-state/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

let counter = 0
const freshKey = (): string => `async-${++counter}`
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** A Map behind random 0–`max` ms delays: what a real async backend looks like. */
function delayed(max = 5, seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed))
  const wait = (): Promise<void> => sleep(Math.floor(Math.random() * (max + 1)))
  const storage: AsyncStorageLike = {
    getItem: async (key) => (await wait(), map.get(key) ?? null),
    setItem: async (key, value) => void (await wait(), map.set(key, value)),
    removeItem: async (key) => void (await wait(), map.delete(key))
  }
  return { storage, map }
}

const states: Array<{ destroy: () => void }> = []
afterEach(() => {
  states.splice(0).forEach((state) => state.destroy())
})
const track = <S extends { destroy: () => void }>(state: S): S => (states.push(state), state)

describe('async storage', () => {
  it('async storage hydrates after a tick', async () => {
    const key = freshKey()
    const { storage } = delayed(5, { [key]: '"stored"' })
    const state = track(createSmartState('initial', { persist: true, storageKey: key, storage }))
    const listener = vi.fn()
    state.subscribe(listener)
    expect(state.get()).toBe('initial')
    expect(state.hydrated()).toBe(false)
    await state.rehydrate()
    expect(state.get()).toBe('stored')
    expect(state.hydrated()).toBe(true)
    expect(listener).toHaveBeenCalledWith('stored')
  })

  it('a set before async hydration ends wins', async () => {
    const key = freshKey()
    const { storage, map } = delayed(20, { [key]: '"theirs"' })
    const state = track(createSmartState('initial', { persist: true, storageKey: key, storage }))
    state.get()
    state.set('mine')
    await new Promise<void>((resolve) => state.onHydrated(resolve))
    await state.flush()
    expect(state.get()).toBe('mine')
    expect(state.hydrated()).toBe(true)
    expect(map.get(key)).toBe('"mine"')
  })

  it('async writes land in order, last wins', async () => {
    const key = freshKey()
    const { storage, map } = delayed(20)
    const state = track(createSmartState(0, { persist: true, storageKey: key, storage }))
    for (let i = 1; i <= 10; i++) state.set(i)
    await state.flush()
    expect(map.get(key)).toBe('10')
  })

  it('rejected getItem reports read and keeps the initial value', async () => {
    const onError = vi.fn()
    const storage: AsyncStorageLike = {
      getItem: () => Promise.reject(new Error('locked')),
      setItem: () => Promise.resolve(),
      removeItem: () => Promise.resolve()
    }
    const state = track(createSmartState('initial', { persist: true, storageKey: freshKey(), storage, onError }))
    await state.rehydrate()
    expect(state.get()).toBe('initial')
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'locked' }), 'read')
  })

  it('rejected setItem reports write', async () => {
    const onError = vi.fn()
    const storage: AsyncStorageLike = {
      getItem: () => Promise.resolve(null),
      setItem: () => Promise.reject(new Error('quota')),
      removeItem: () => Promise.resolve()
    }
    const state = track(createSmartState('a', { persist: true, storageKey: freshKey(), storage, onError }))
    state.set('b')
    await state.flush()
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'quota' }), 'write')
  })

  it('async migrate upgrades on hydration', async () => {
    const key = freshKey()
    const { storage } = delayed(5, { [key]: JSON.stringify({ __vss: 1, value: '"old"', v: 1 }) })
    const state = track(
      createSmartState('initial', {
        persist: true,
        storageKey: key,
        storage,
        version: 2,
        migrate: async (value) => (await sleep(1), `${value as string}->2`)
      })
    )
    await state.rehydrate()
    expect(state.get()).toBe('old->2')
  })

  it('async schema validates', async () => {
    const key = freshKey()
    localStorage.setItem(key, '"ok"')
    const schema = {
      '~standard': {
        version: 1 as const,
        vendor: 'test',
        validate: async (value: unknown) =>
          typeof value === 'string' ? { value } : { issues: [{ message: 'not a string' }] }
      }
    }
    const state = track(createSmartState('initial', { persist: true, storageKey: key, schema }))
    expect(state.get()).toBe('initial')
    await state.rehydrate()
    expect(state.get()).toBe('ok')
  })

  it('async serializer reads and writes', async () => {
    const key = freshKey()
    const upper: Serializer<string> = {
      read: async (raw) => raw.toLowerCase(),
      write: async (value) => value.toUpperCase()
    }
    localStorage.setItem(key, 'STORED')
    const state = track(createSmartState('initial', { persist: true, storageKey: key, serializer: upper }))
    await state.rehydrate()
    expect(state.get()).toBe('stored')
    state.set('next')
    await state.flush()
    expect(localStorage.getItem(key)).toBe('NEXT')
  })

  it('writeDebounce with async storage warns once in dev', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { storage } = delayed(1)
    const state = track(createSmartState(0, { persist: true, storageKey: freshKey(), storage, writeDebounce: 5 }))
    state.set(1)
    await state.flush()
    state.set(2)
    await state.flush()
    expect(warn.mock.calls.filter(([message]) => String(message).includes('pagehide'))).toHaveLength(1)
    warn.mockRestore()
  })
})
