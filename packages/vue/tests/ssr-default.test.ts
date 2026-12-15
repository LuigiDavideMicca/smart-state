// hydrate defaults to 'auto': a component hydrating server HTML reads storage
// after mount, so the first client render matches the server's.
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { resetStores } from '@smart-state/core/internal'
import { useState } from '../src/index'

describe("hydrate: 'auto'", () => {
  it('createSSRApp hydration has no mismatch with a stored value', async () => {
    const View = defineComponent({
      setup() {
        const [theme] = useState('light', { persist: true, storageKey: 'ssr-theme' })
        return () => h('p', { class: theme.value }, theme.value)
      }
    })
    const html = await renderToString(createSSRApp(View))
    // the server is another process: nothing it rendered lives in this tab
    resetStores()
    localStorage.setItem('ssr-theme', '"dark"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    createSSRApp(View).mount(container)
    const mismatches = [...warn.mock.calls, ...error.mock.calls].filter((args) => String(args[0]).includes('Hydration'))
    expect(mismatches).toEqual([])
    await nextTick()
    expect(container.textContent).toBe('dark')
    warn.mockRestore()
    error.mockRestore()
    container.remove()
  })
})
