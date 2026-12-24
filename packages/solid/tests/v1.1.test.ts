// What 1.1 fixed and added in the Solid binding.
import type { AsyncStorageLike } from '@smart-state/core'
import { peekSmartState, resetStores } from '@smart-state/core/internal'
import { createEffect, createRenderEffect, createRoot, createSignal, sharedConfig } from 'solid-js'
import { beforeEach, expect, it } from 'vitest'
import { createSmartHydrated, createSmartSelector, createSmartState, setSmartState, shallowEqual } from '../src/index'

const hydration = sharedConfig as { context?: unknown }
const wait = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const options = (storageKey: string) => ({ persist: true as const, storageKey })
beforeEach(() => {
  hydration.context = undefined
  resetStores()
  localStorage.clear()
})

it('a selector runs its readers only when the slice changes', () => {
  const seen: unknown[] = []
  const [set, dispose] = createRoot((dispose) => {
    const [, set] = createSmartState({ a: 1, b: 1 }, options('s1'))
    const slice = createSmartSelector<{ a: number }, unknown>('s1', (v) => ({ a: v?.a }), shallowEqual)
    createRenderEffect(() => seen.push(slice()))
    return [set, dispose]
  })
  set({ a: 1, b: 2 })
  setSmartState('s1', { a: 2, b: 2 })
  expect(seen).toEqual([{ a: 1 }, { a: 2 }])
  dispose()
})

it('a selector made before the state, on a key that changes', () =>
  createRoot((dispose) => {
    const [key, setKey] = createSignal('s2')
    const slice = createSmartSelector<number, number>(key, (v) => v ?? -1)
    expect(slice()).toBe(-1)
    createSmartState(5, options('s2'))
    expect(slice()).toBe(5)
    createSmartState(6, options('s3'))
    setKey('s3')
    expect(slice()).toBe(6)
    dispose()
  }))

it('hydrated() is reactive, by state and by key', async () => {
  const storage: AsyncStorageLike = {
    getItem: () => wait(5).then(() => '1'),
    setItem: () => {},
    removeItem: () => {}
  }
  const seen: unknown[] = []
  const dispose = createRoot((dispose) => {
    const [, , { hydrated }] = createSmartState(0, { ...options('s4'), storage })
    const byKey = createSmartHydrated('s4')
    createRenderEffect(() => seen.push([hydrated(), byKey()].join()))
    return dispose
  })
  await wait(20)
  expect(seen[0]).toBe('false,false')
  expect(seen[seen.length - 1]).toBe('true,true')
  dispose()
})

it('while hydrating a selector shows what the server did, then its slice', async () => {
  localStorage.setItem('s5', '7')
  const seen: unknown[] = []
  hydration.context = { id: '0' }
  const dispose = createRoot((dispose) => {
    createSmartState(0, options('s5'))
    const n = createSmartSelector<number, unknown>('s5', (v) => v ?? 'none')
    createRenderEffect(() => seen.push(n()))
    return dispose
  })
  hydration.context = undefined
  await wait()
  expect([seen[0], seen[seen.length - 1]]).toEqual(['none', 7])
  dispose()
})

it('a read after destroy() on another key subscribes to nothing', () => {
  const [key, setKey] = createSignal('s6')
  const [value, , { destroy }] = createRoot(() => createSmartState('x', { persist: true, storageKey: key }))
  destroy()
  setKey('s7')
  expect(value()).toBe('x')
  expect(peekSmartState('s7')).toBeUndefined()
})

it('an effect sees the value once per change', async () => {
  const seen: number[] = []
  const dispose = createRoot((dispose) => {
    const [n, set] = createSmartState(0, options('s8'))
    createEffect(() => seen.push(n()))
    queueMicrotask(() => set(1))
    return dispose
  })
  await wait()
  expect(seen).toEqual([0, 1])
  dispose()
})
