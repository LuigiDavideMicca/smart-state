import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as core from '@smart-state/core'
import * as lite from '@smart-state/core/lite'
import { withHistory, keyedState } from '@smart-state/core/history'
import { urlStorage } from '@smart-state/core/url'
import { bindSmartState, resetStores, smartStore } from '@smart-state/core/internal'
const { createSmartState } = core
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const event = (key: string, newValue: string | null) =>
  window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: localStorage }))
const slow = (ms = 20, seed: Record<string, string> = {}, name?: string) => {
  const map = new Map(Object.entries(seed))
  const later = <T,>(f: () => T): Promise<T> => new Promise((r) => setTimeout(() => r(f()), ms))
  return { map, storage: { ...(name && { name }), getItem: (k: string) => later(() => map.get(k) ?? null), setItem: (k: string, v: string) => later(() => void map.set(k, v)), removeItem: (k: string) => later(() => void map.delete(k)) } }
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetStores() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

it('R: a set past the expiry, before the timer fired, stays stored', async () => {
  const now = Date.now()
  const spy = vi.spyOn(Date, 'now').mockReturnValue(now)
  const s = createSmartState('init', { persist: true, storageKey: 'r', ttl: 60_000 })
  s.set('old')
  spy.mockReturnValue(now + 61_000)
  s.set('new')
  await Promise.resolve()
  expect(s.get()).toBe('new')
  expect(localStorage.getItem('r')).toContain('new')
})
it('S1: get past expiry keeps what another tab renewed (sync, no syncTabs)', async () => {
  const now = Date.now()
  const spy = vi.spyOn(Date, 'now').mockReturnValue(now)
  const s = createSmartState('init', { persist: true, storageKey: 's1', ttl: 60_000 })
  s.set('old')
  localStorage.setItem('s1', JSON.stringify({ __vss: 1, value: '"theirs"', expires: now + 110_000 }))
  spy.mockReturnValue(now + 61_000)
  s.get()
  await Promise.resolve()
  expect(localStorage.getItem('s1')).toContain('theirs')
})
it('S2: expiry timer with async storage keeps what another tab renewed', async () => {
  const { storage, map } = slow(1)
  const s = createSmartState('init', { persist: true, storageKey: 's2', ttl: 60, storage })
  await s.whenHydrated(); s.set('old'); await s.flush()
  map.set('s2', JSON.stringify({ __vss: 1, value: '"theirs"', expires: Date.now() + 100_000 }))
  await wait(120)
  expect(map.get('s2')).toContain('theirs')
})
it('S3: a getItem that rejects at expiry is no unhandled rejection', async () => {
  const seen: unknown[] = []
  const on = (e: unknown) => void seen.push(e)
  process.on('unhandledRejection', on)
  let fail = false
  const storage = { getItem: async () => { if (fail) throw new Error('gone'); return null }, setItem: async () => {}, removeItem: async () => {} }
  const s = createSmartState('init', { persist: true, storageKey: 's3', ttl: 30, storage, onError: () => {} })
  await s.whenHydrated(); s.set('x'); await s.flush(); fail = true
  await wait(80)
  process.off('unhandledRejection', on)
  expect(seen).toEqual([])
})
it('E1: a clear during a pause deletes at once, and not what another tab wrote later', () => {
  const s = createSmartState('init', { persist: true, storageKey: 'e1', syncTabs: true })
  s.set('a'); core.pauseSmartStates(); s.clear()
  expect(localStorage.getItem('e1')).toBeNull()
  localStorage.setItem('e1', '"theirs"'); event('e1', '"theirs"')
  expect(s.get()).toBe('theirs')
  core.resumeSmartStates()
  expect(localStorage.getItem('e1')).toBe('"theirs"')
})
it('E2: a clear queued behind a write does not delete what another tab wrote later', async () => {
  const { storage, map } = slow(30, {}, 'e2store')
  const s = createSmartState('init', { persist: true, storageKey: 'e2', storage, syncTabs: true })
  await s.whenHydrated()
  s.set('a'); s.clear()
  await wait(10)
  const other = new BroadcastChannel('vss:e2store:e2')
  other.postMessage('"theirs"')
  for (let i = 0; i < 15 && s.get() !== 'theirs'; i++) await wait(1)
  expect(s.get()).toBe('theirs')
  await s.flush()
  await wait(150); other.close()
  expect(JSON.stringify(s.get() === 'init' ? undefined : s.get())).toBe(map.get('e2'))
})
it('H: a value heard while an own write is in flight: tab ends on what storage holds', async () => {
  const { storage, map } = slow(60, {}, 'hstore')
  const s = createSmartState('init', { persist: true, storageKey: 'h', storage, syncTabs: true })
  await s.whenHydrated()
  s.set('mine')
  const other = new BroadcastChannel('vss:hstore:h')
  map.set('h', '"theirs"')
  other.postMessage('"theirs"')
  await wait(400); other.close()
  expect(map.get('h')).toBe(JSON.stringify(s.get()))
})
it('BI: typing within 100 ms of a crossing is not dropped', async () => {
  const s = createSmartState('init', { persist: true, storageKey: 'bi', syncTabs: true, writeDebounce: 200 })
  s.set('a'); await s.flush() // storage: a
  event('bi', '"b"') // the other tab's earlier write, heard late; storage keeps ours
  await wait(30)
  s.set('typed')
  await wait(400)
  expect([s.get(), localStorage.getItem('bi')]).toEqual(['typed', '"typed"'])
})
it('AL: session + broadcast: a renewal heard is stored in this tab too', async () => {
  const s = createSmartState('init', { persist: true, storageKey: 'al', storageType: 'session', syncTabs: 'broadcast', ttl: 60_000 })
  s.set('v')
  const later = Date.now() + 500_000
  const other = new BroadcastChannel('vss:session:al')
  other.postMessage(JSON.stringify({ __vss: 1, value: '"v"', expires: later }))
  await wait(50); other.close()
  expect(sessionStorage.getItem('al')).toContain(String(later))
})
it('AF1: declared, watched, then created with the same arguments: no warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  core.declareSmartState('light', { persist: true, storageKey: 'af' })
  const off = core.subscribeSmartState('af', () => {})
  createSmartState('light', { persist: true, storageKey: 'af' })
  off()
  expect(warn).not.toHaveBeenCalled()
})
it('BC1: an abandoned render with a ttl arms no timer (onExpire not called)', async () => {
  localStorage.setItem('bc', JSON.stringify({ __vss: 1, value: '"v"', expires: Date.now() + 40 }))
  const onExpire = vi.fn()
  const o = { persist: true as const, storageKey: 'bc', ttl: 40, onExpire }
  smartStore('init', o, undefined, true)!.get() // rendered, never committed
  await wait(10)
  const s = createSmartState('init', o); s.get()
  await wait(100)
  expect(onExpire).toHaveBeenCalledTimes(1)
})
it('HI1: undo right after an async hydration does not replace the stored value', async () => {
  const { storage, map } = slow(5, { doc: '"my long document"' })
  const s = createSmartState('', { persist: true, storageKey: 'doc', storage })
  const h = withHistory(s)
  await s.whenHydrated(); await wait(5)
  expect(h.canUndo()).toBe(false)
  h.undo(); await s.flush()
  expect(map.get('doc')).toBe('"my long document"')
})
it('HI2: keyedState history made before the state', async () => {
  localStorage.setItem('doc2', '"text"')
  const h = withHistory(keyedState<string>('doc2'))
  createSmartState('', { persist: true, storageKey: 'doc2' }).get()
  h.undo()
  expect(localStorage.getItem('doc2')).toBe('"text"')
})
it('PA: a paused bound state stays paused for by-key writes', () => {
  const s = bindSmartState('init', { persist: true, storageKey: 'pa' })
  core.pauseSmartStates()
  core.setSmartState('pa', 'x')
  expect(localStorage.getItem('pa')).toBe(null)
})
