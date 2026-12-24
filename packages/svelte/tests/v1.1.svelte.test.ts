// What 1.1 fixed and added in the Svelte binding.
import { peekSmartState, resetStores } from '@smart-state/core/internal'
import type { AsyncStorageLike } from '@smart-state/core'
import { flushSync } from 'svelte'
import { get } from 'svelte/store'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setSmartState, shallowEqual, smartHydrated, smartSelector, smartState } from '../src/index'

const wait = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const options = (storageKey: string) => ({ persist: true as const, storageKey })
const follow = (read: () => unknown): { seen: unknown[]; stop: () => void } => {
  const seen: unknown[] = []
  const stop = $effect.root(() => {
    $effect(() => void seen.push(read()))
  })
  flushSync()
  return { seen, stop }
}
beforeEach(() => {
  resetStores()
  localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

it('a selector runs its readers only when the slice changes, and is a store', () => {
  const state = smartState({ a: 1, b: 1 }, options('v1'))
  const slice = smartSelector<{ a: number }, unknown>('v1', (v) => ({ a: v?.a }), shallowEqual)
  const owner = follow(() => state.current)
  const { seen, stop } = follow(() => slice.current)
  state.current = { a: 1, b: 2 }
  flushSync()
  setSmartState('v1', { a: 2, b: 2 })
  flushSync()
  expect(seen).toEqual([{ a: 1 }, { a: 2 }])
  expect(get(slice)).toEqual({ a: 2 })
  stop(); owner.stop()
})

it('a selector follows a key that changes, and lets go of it', async () => {
  let key = $state('v2')
  const slice = smartSelector<number, number>(() => key, (v) => v ?? -1)
  const { seen, stop } = follow(() => slice.current)
  const a = follow(() => smartState(5, options('v2')).current)
  flushSync()
  const b = follow(() => smartState(6, options('v3')).current)
  key = 'v3'
  flushSync()
  expect(seen).toEqual([-1, 5, 6])
  a.stop(); b.stop(); stop()
  await wait(1100) // the hold after the last use
  expect(peekSmartState('v3')).toBeUndefined()
})

it('hydrated() is reactive, by state and by key', async () => {
  const storage: AsyncStorageLike = { getItem: () => wait(5).then(() => '1'), setItem: () => {}, removeItem: () => {} }
  const state = smartState(0, { ...options('v4'), storage })
  const byKey = smartHydrated('v4')
  const { seen, stop } = follow(() => [state.hydrated(), byKey.current].join())
  await wait(20)
  flushSync()
  expect(seen[0]).toBe('false,false')
  expect(seen[seen.length - 1]).toBe('true,true')
  stop()
})

it('a client-only page is not serialized to look for server HTML', () => {
  const read = vi.spyOn(Element.prototype, 'innerHTML', 'get')
  smartState(0, options('v5'))
  expect(read).not.toHaveBeenCalled()
})

it('reading on the server starts no timer', async () => {
  const original = globalThis.window
  vi.resetModules()
  vi.stubGlobal('window', undefined)
  const server = await import('../src/index')
  vi.stubGlobal('document', undefined)
  const timer = vi.spyOn(globalThis, 'setTimeout')
  expect(server.smartState(3, options('v6')).current).toBe(3)
  expect(timer).not.toHaveBeenCalled()
  vi.stubGlobal('window', original)
})
