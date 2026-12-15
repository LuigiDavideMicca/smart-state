// Server rendering, per adapter: the initial value, storage never touched,
// nothing shared between requests, no channel or timer left open.
import {
  createSmartState as createVanilla,
  readSmartCookie
} from '@smart-state/core'
import { useSmartState } from '@smart-state/react'
import { readSmartCookie as readFromReactServer } from '@smart-state/react/server'
import { createSmartState as createSolid } from '@smart-state/solid'
import { useState } from '@smart-state/vue'
import { createElement } from 'react'
import { renderToString as renderReact } from 'react-dom/server'
import { renderToString as renderSolid } from 'solid-js/web'
import { render as renderSvelte } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString as renderVue } from 'vue/server-renderer'
import Count from './Count.svelte'

const options = { persist: true, storageKey: 'ssr-count', syncTabs: 'broadcast', ttl: 1000 } as const

describe('on the server', () => {
  it('runs without a window', () => {
    expect(typeof window).toBe('undefined')
  })

  it('vanilla: the initial value, and nothing shared between requests', () => {
    const first = createVanilla(3, options)
    expect(first.get()).toBe(3)
    first.set(9)
    first.subscribe(() => {})
    const second = createVanilla(3, options)
    expect(second.get()).toBe(3)
    first.destroy()
  })

  it('react renders the initial value', () => {
    const Count = (): ReturnType<typeof createElement> => {
      const [count] = useSmartState(3, options)
      return createElement('p', null, count)
    }
    expect(renderReact(createElement(Count))).toBe('<p>3</p>')
  })

  it('vue renders the initial value', async () => {
    const app = createSSRApp(
      defineComponent({
        setup() {
          const [count] = useState(3, options)
          return () => h('p', count.value)
        }
      })
    )
    expect(await renderVue(app)).toBe('<p>3</p>')
  })

  it('solid renders the initial value', () => {
    const html = renderSolid(() => {
      const [count] = createSolid(3, options)
      return String(count())
    })
    expect(html).toBe('3')
  })

  it('svelte renders the initial value', () => {
    expect(renderSvelte(Count).body).toContain('<p>3</p>')
  })

  it('readSmartCookie reads the request cookie, from core and @smart-state/react/server', () => {
    const header = `a=1; theme=${encodeURIComponent(JSON.stringify({ __vss: 1, value: '"dark"', v: 2 }))}`
    expect(readSmartCookie(header, 'theme', { version: 2 })).toBe('dark')
    expect(readFromReactServer(header, 'theme', { version: 2 })).toBe('dark')
    expect(readSmartCookie(header, 'theme', { version: 3 })).toBeUndefined()
  })
})
