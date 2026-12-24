import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as core from '@smart-state/core'
import * as lite from '@smart-state/core/lite'
import { urlStorage } from '@smart-state/core/url'
import { resetStores } from '@smart-state/core/internal'
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
beforeEach(() => { localStorage.clear(); resetStores() })
// order matters: lite alone first
it('X: lite + urlStorage follows back and forward', () => {
  const s = lite.createSmartState('all', { persist: true, storageKey: 'f', storage: urlStorage() })
  s.set('done')
  history.replaceState(null, '', location.pathname + '?f=%22open%22')
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(s.get()).toBe('open')
})
it('CC: lite clear while paused removes on resume', () => {
  const s = lite.createSmartState('init', { persist: true, storageKey: 'cc' })
  s.set('x'); lite.pauseSmartStates(); s.clear(); lite.resumeSmartStates()
  expect(localStorage.getItem('cc')).toBe(null)
})
it('BB: lite store first, then the full entry with a version on the key', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const a = lite.createSmartState({ n: 0 }, { persist: true, storageKey: 'bb' })
  a.get()
  const opts = { persist: true as const, storageKey: 'bb', version: 2 }
  const b = core.createSmartState({ n: 0 }, opts)
  b.set({ n: 5 })
  console.log('BB raw', localStorage.getItem('bb'))
  resetStores() // reload; now only the full entry
  expect(core.createSmartState({ n: 0 }, opts).get()).toEqual({ n: 5 })
})
it('BB2: ttl asked by the full entry on a lite store', async () => {
  const reg = (globalThis as any)[Symbol.for('@smart-state/core@1.1')]
  reg.full = false
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const a = lite.createSmartState('i', { persist: true, storageKey: 'bb2' }); a.get()
  const b = core.createSmartState('i', { persist: true, storageKey: 'bb2', ttl: 20 })
  b.set('x'); await wait(60)
  expect(b.get()).toBe('i')
})
