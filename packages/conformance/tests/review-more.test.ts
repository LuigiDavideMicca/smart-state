import { beforeEach, expect, it, vi } from 'vitest'
import * as core from '@smart-state/core'
import { resetStores } from '@smart-state/core/internal'
import { urlStorage } from '@smart-state/core/url'
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetStores() })
it('M1: nothing reaches sessionStorage from another tab while the page is paused', async () => {
  const s = core.createSmartState('i', { persist: true, storageKey: 'm1', storageType: 'session', syncTabs: 'broadcast' }); s.get()
  core.pauseSmartStates()
  const o = new BroadcastChannel('vss:session:m1'); o.postMessage('"x"'); await wait(40); o.close()
  expect(sessionStorage.getItem('m1')).toBe(null)
})
it('M2: a default entry deleted by the user stays deleted with omit()', () => {
  const init = { token: '', columns: { a: true, b: true } as Record<string, boolean> }
  const o = { persist: true as const, storageKey: 'm2', partialize: core.omit<typeof init>('token') }
  const s = core.createSmartState(init, o); s.set({ token: 't', columns: { a: true } }); s.destroy(); resetStores()
  expect(core.createSmartState(init, o).get().columns).toEqual({ a: true })
})
it('M3: a url write leaves the others parameters as they were', () => {
  history.replaceState(null, '', '/?debug&q=a%20b')
  core.createSmartState('all', { persist: true, storageKey: 'f', storage: urlStorage() }).set('x')
  expect(location.search).toBe('?debug&q=a%20b&f=%22x%22')
})
it('M4: throttled writes go on after the clock is set back', async () => {
  const s = core.createSmartState(0, { persist: true, storageKey: 'm4', writeDebounce: core.throttle(20) }); s.set(1)
  const real = Date.now; const spy = vi.spyOn(Date, 'now').mockImplementation(() => real() - 3_600_000)
  s.set(2); await wait(80); spy.mockRestore()
  expect(localStorage.getItem('m4')).toBe('2')
})
it('M5: a paused state unmounted and used again is still paused', () => {
  const o = { persist: true as const, storageKey: 'm5' }
  const s = core.createSmartState('i', o); core.pauseSmartStates(); s.destroy()
  const t = core.createSmartState('i', o); t.set('x')
  expect(localStorage.getItem('m5')).toBe(null)
})
