import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEffect, createRoot } from 'solid-js'
import { createSmartState as solidState } from '@smart-state/solid'
import { resetStores } from '@smart-state/core/internal'
import * as core from '@smart-state/core'
import { useState } from '@smart-state/vue'
import { effectScope, nextTick } from 'vue'
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const empty = () => { const map = new Map<string, string>(); return { getItem: async (k: string) => { await wait(5); return map.get(k) ?? null }, setItem: async (k: string, v: string) => void map.set(k, v), removeItem: async (k: string) => void map.delete(k) } }
beforeEach(() => { localStorage.clear(); resetStores() })
afterEach(() => vi.restoreAllMocks())
it('SO1: solid hydrated() turns true with nothing stored (async)', async () => {
  const seen: boolean[] = []
  const stop = createRoot((d) => { const [, , c] = solidState('init', { persist: true, storageKey: 'so1', storage: empty() }); createEffect(() => void seen.push(c.hydrated())); return d })
  await wait(40); stop()
  expect(seen).toEqual([false, true])
})
it('SO2: solid persistent() reacts to a failed write', async () => {
  const seen: boolean[] = []; let set!: (v: string) => void
  const storage = { getItem: () => null, setItem: () => { throw new Error('quota') }, removeItem: () => {} }
  const stop = createRoot((d) => { const [, s, c] = solidState('init', { persist: true, storageKey: 'so2', storage, writeDebounce: 10, onError: () => {} }); set = s; createEffect(() => void seen.push(c.persistent())); return d })
  await wait(5); set('x'); await wait(40); stop()
  expect(seen[seen.length - 1]).toBe(false)
})
it('VQ1: vue, two setState in a tick back to the same value, then assignments', async () => {
  const scope = effectScope()
  await scope.run(async () => {
    const [on, setOn] = useState(false, { persist: true, storageKey: 'vq1' })
    setOn(true); setOn(false); await nextTick()
    on.value = true; await nextTick()
    expect(localStorage.getItem('vq1')).toBe('true')
    on.value = false; await nextTick()
    expect([on.value, localStorage.getItem('vq1'), core.getSmartState('vq1')]).toEqual([false, 'false', false])
  }); scope.stop()
})
it('VQ2: vue, a setter then an assignment in one tick, later the setter value again', async () => {
  const scope = effectScope()
  await scope.run(async () => {
    const [v, set] = useState('a', { persist: true, storageKey: 'vq2' })
    set('b'); v.value = 'c'; await nextTick()
    v.value = 'b'; await nextTick()
    expect([v.value, localStorage.getItem('vq2')]).toEqual(['b', '"b"'])
  }); scope.stop()
})
it('UN: touch(true) with an async serializer that rejects is no unhandled rejection', async () => {
  const seen: unknown[] = []; const on = (e: unknown) => void seen.push(e); process.on('unhandledRejection', on)
  const scope = effectScope(); const onError = vi.fn(); let ok = true
  const serializer = { read: async (r: string) => JSON.parse(r), write: async (v: unknown) => { if (!ok) throw new Error('no key'); return JSON.stringify(v) } }
  await scope.run(async () => {
    const [v, , c] = useState({ n: 1 }, { persist: true, storageKey: 'un', serializer, deepWatch: true, onError })
    await wait(5); (v.value as any).n = 2; await nextTick(); await wait(5); ok = false; (v.value as any).n = 3
    await c.flush(); await wait(5)
  }); scope.stop(); await wait(10); process.off('unhandledRejection', on)
  expect(seen).toEqual([])
})
