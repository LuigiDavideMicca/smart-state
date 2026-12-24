import { resetStores } from '@smart-state/core/internal'
import * as core from '@smart-state/core'
import { flushSync } from 'svelte'
import { beforeEach, afterEach, expect, it } from 'vitest'
import { smartSelector, smartState, smartHydrated } from '../src/index'
const wait = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms))
const follow = (read: () => unknown) => { const seen: unknown[] = []; const stop = $effect.root(() => { $effect(() => void seen.push(read())) }); flushSync(); return { seen, stop } }
beforeEach(() => { resetStores(); localStorage.clear() }); afterEach(() => { document.body.innerHTML = '' })
it('LM: a set to the stored value while the server view shows reaches the page', async () => {
  document.body.innerHTML = '<!--[--><p>light</p><!--]-->'
  localStorage.setItem('lm', '"dark"')
  const theme = smartState('light', { persist: true, storageKey: 'lm' }) // module state
  const { seen, stop } = follow(() => theme.current)
  expect(seen).toEqual(['light'])
  theme.current = 'dark'
  await wait(20); flushSync()
  expect(seen[seen.length - 1]).toBe('dark'); stop()
})
it('SV1: hydrated() turns true with nothing stored', async () => {
  const storage = { getItem: () => wait(5).then(() => null), setItem: async () => {}, removeItem: async () => {} }
  const s = smartState(0, { persist: true, storageKey: 'sv1', storage })
  const { seen, stop } = follow(() => s.hydrated()); await wait(30); flushSync()
  expect(seen).toEqual([false, true]); stop()
})
it('SV2: persistent() is reactive', async () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error('quota') }, removeItem: () => {} }
  const s = smartState('i', { persist: true, storageKey: 'sv2', storage, writeDebounce: 5, onError: () => {} })
  const { seen, stop } = follow(() => [s.current, s.persistent()].join()); s.current = 'x'; flushSync(); await wait(30); flushSync()
  expect(seen[seen.length - 1]).toBe('x,false'); stop()
})
it('SV3: $derived reads of a state and a selector', async () => {
  localStorage.setItem('sv3', '5')
  core.declareSmartState(0, { persist: true, storageKey: 'sv3', syncTabs: 'broadcast' })
  const sel = smartSelector<number, number>('sv3', (v) => (v ?? 0) * 2)
  const h = smartHydrated('sv3')
  const seen: unknown[] = []
  const stop = $effect.root(() => { const d = $derived(sel.current + 1); const e = $derived(h.current); $effect(() => void seen.push([d, e].join())) })
  flushSync(); core.setSmartState('sv3', 7); flushSync(); await wait(20); flushSync()
  console.log('SV3', JSON.stringify(seen)); expect(seen[seen.length - 1]).toBe('15,true'); stop()
})
