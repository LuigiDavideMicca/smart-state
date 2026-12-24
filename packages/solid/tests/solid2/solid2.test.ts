// The binding on Solid 2. Its types differ from Solid 1's, which this package
// is checked against: what is used of it is declared here.
import type { AsyncStorageLike } from '@smart-state/core'
import { peekSmartState, resetStores } from '@smart-state/core/internal'
import * as solid from 'solid-js'
import { beforeEach, expect, it, vi } from 'vitest'
import { createSmartHydrated, createSmartSelector, createSmartState, shallowEqual } from '../../src/index'

const { createEffect, createRoot, createSignal, flush, sharedConfig } = solid as unknown as {
  createEffect: <T>(compute: () => T, effect: (value: T) => void) => void
  createRoot: <T>(fn: (dispose: () => void) => T) => T
  createSignal: <T>(value: T) => [() => T, (next: T) => void]
  flush: () => void
  sharedConfig: { hydrating: boolean }
}
const wait = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const options = (storageKey: string) => ({ persist: true as const, storageKey })

let warnings: unknown[][]
beforeEach(() => {
  resetStores()
  localStorage.clear()
  sharedConfig.hydrating = false
  vi.restoreAllMocks()
  warnings = vi.spyOn(console, 'warn').mockImplementation(() => {}).mock.calls
})

it('is Solid 2', () => expect('onSettled' in solid && !('onMount' in solid)).toBe(true))

it('an effect follows the state, and writes are read back at once', () => {
  localStorage.setItem('t1', '1')
  const seen: number[] = []
  const [count, set, dispose] = createRoot((dispose) => {
    const [count, set] = createSmartState(0, options('t1'))
    createEffect(count, (n) => void seen.push(n))
    return [count, set, dispose] as const
  })
  flush()
  set((n) => n + 1)
  expect(count()).toBe(2)
  flush()
  expect(seen).toEqual([1, 2])
  expect(localStorage.getItem('t1')).toBe('2')
  dispose()
  expect(peekSmartState('t1')).toBeUndefined()
  expect(warnings).toEqual([])
})

it('while hydrating shows the initial value, then the stored one', async () => {
  localStorage.setItem('t2', '"stored"')
  const seen: unknown[] = []
  sharedConfig.hydrating = true
  const dispose = createRoot((dispose) => {
    const [value] = createSmartState('initial', options('t2'))
    const slice = createSmartSelector<string, unknown>('t2', (v) => v ?? 'none')
    createEffect(() => [value(), slice()].join(), (v) => void seen.push(v))
    return dispose
  })
  sharedConfig.hydrating = false
  flush()
  await wait()
  expect(seen[0]).toBe('initial,none')
  expect(seen[seen.length - 1]).toBe('stored,stored')
  dispose()
})

it('selectors, a reactive key and the hydration status', async () => {
  const storage: AsyncStorageLike = { getItem: () => wait(5).then(() => '1'), setItem: () => {}, removeItem: () => {} }
  const seen: unknown[] = []
  const statuses: unknown[] = []
  const [set, setKey, value, dispose] = createRoot((dispose) => {
    const [, set] = createSmartState({ a: 1, b: 1 }, options('t3'))
    const slice = createSmartSelector<{ a: number }, { a?: number | undefined }>('t3', (v) => ({ a: v?.a }), shallowEqual)
    createEffect(slice, (v) => void seen.push(v.a))
    const [key, setKey] = createSignal('t4')
    localStorage.setItem('t5', '"five"')
    const [value] = createSmartState('x', { persist: true, storageKey: key })
    const [, , { hydrated }] = createSmartState(0, { ...options('t6'), storage })
    const byKey = createSmartHydrated('t6')
    createEffect(() => [hydrated(), byKey()].join(), (v) => void statuses.push(v))
    return [set, setKey, value, dispose] as const
  })
  flush()
  set({ a: 1, b: 2 })
  flush()
  set({ a: 2, b: 2 })
  flush()
  expect(seen).toEqual([1, 2])
  setKey('t5')
  flush()
  expect(value()).toBe('five')
  await wait(20)
  flush()
  expect(statuses[0]).toBe('false,false')
  expect(statuses[statuses.length - 1]).toBe('true,true')
  dispose()
})
