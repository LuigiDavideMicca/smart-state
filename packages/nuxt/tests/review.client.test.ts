import { beforeEach, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { resetStores } from '@smart-state/core/internal'
import { useSmartState } from '../src/runtime/useSmartState'
import { resetNuxtApp } from './nuxt-app'
const wait = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms))
beforeEach(() => { vi.restoreAllMocks(); resetNuxtApp(); resetStores(); localStorage.clear(); document.body.innerHTML = '' })
const mount = (...setups: Array<() => () => unknown>) => { const app = createApp({ render: () => setups.map((setup) => h(defineComponent({ setup: setup as never }))) }); const el = document.createElement('div'); app.mount(el); return { app, el } }
it('NX1: two components with the same call: no "different options" warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const use = () => { const [t] = useSmartState('light', { persist: true, storageKey: 'nx1' }); return () => h('i', t.value) }
  const { app } = mount(use, use); app.unmount()
  expect(warn.mock.calls.flat().join(' ')).not.toContain('different options')
})
it('NX2: syncTabs of a second user opens the channel', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const a = () => { const [t] = useSmartState('light', { persist: true, storageKey: 'nx2' }); return () => h('i', t.value) }
  const b = () => { const [t] = useSmartState('light', { persist: true, storageKey: 'nx2', syncTabs: 'broadcast' }); return () => h('b', t.value) }
  const { app, el } = mount(a, b)
  const other = new BroadcastChannel('vss:nx2'); other.postMessage('"dark"'); await wait(50); other.close(); await nextTick()
  const html = el.innerHTML; app.unmount()
  expect(html).toContain('<b>dark</b>')
})
