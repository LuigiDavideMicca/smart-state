// In real components: hydration and the $store syntax.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { flushSync, hydrate, mount, unmount } from 'svelte'
import { compile } from 'svelte/compiler'
import { render } from 'svelte/server'
import { resetStores } from '@smart-state/core/internal'
import { describe, expect, it, vi } from 'vitest'
import Counter from './fixtures/Counter.svelte'
import Theme from './fixtures/Theme.svelte'

describe('components', () => {
  it('hydration renders the server value first', async () => {
    // the test environment compiles components for the client: the server
    // render needs the server build of the same file
    const fixtures = join(process.cwd(), 'tests', 'fixtures')
    const source = readFileSync(join(fixtures, 'Theme.svelte'), 'utf8')
    const server = join(fixtures, 'Theme.server.generated.js')
    writeFileSync(server, compile(source, { generate: 'server', filename: 'Theme.svelte' }).js.code)
    let body: string
    // the server has no document, and what it finds out is not the page's
    vi.stubGlobal('document', undefined)
    try {
      const ServerTheme = (await import(/* @vite-ignore */ pathToFileURL(server).href)).default
      body = render(ServerTheme).body
    } finally {
      vi.unstubAllGlobals()
      rmSync(server)
    }
    // the server is another process: nothing it rendered lives in this tab
    resetStores()
    localStorage.setItem('svelte-ssr-theme', '"dark"')
    const target = document.createElement('div')
    target.innerHTML = body
    document.body.append(target)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = hydrate(Theme, { target })
    const firstHref = target.querySelector('a')!.getAttribute('href')
    expect(firstHref).toBe('/light')
    expect(warn.mock.calls.filter(([message]) => String(message).includes('hydration'))).toEqual([])
    await new Promise((resolve) => setTimeout(resolve, 0))
    flushSync()
    expect(target.querySelector('a')!.getAttribute('href')).toBe('/dark')
    expect(target.textContent).toBe('dark')
    unmount(app)
    target.remove()
    warn.mockRestore()
  })

  it('$store in a component updates and tears down', () => {
    const target = document.createElement('div')
    document.body.append(target)
    const app = mount(Counter, { target, props: { storageKey: 'svelte-counter' } })
    flushSync()
    target.querySelector('button')!.click()
    flushSync()
    expect(target.textContent).toBe('1')
    expect(localStorage.getItem('svelte-counter')).toBe('1')
    unmount(app)
    target.remove()
  })
})
