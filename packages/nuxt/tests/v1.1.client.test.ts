// What 1.1 fixed and added in the Nuxt module, on the client.
import type { AsyncStorageLike } from '@smart-state/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { useCookieStorage } from '../src/runtime/useCookieStorage'
import { getSmartState, useSmartState } from '../src/runtime/useSmartState'
import { finishHydration, resetNuxtApp, seed } from './nuxt-app'

const wait = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const slow = (entries: Record<string, string> = {}): { map: Map<string, string>; storage: AsyncStorageLike } => {
  const map = new Map(Object.entries(entries))
  return {
    map,
    storage: {
      getItem: (k) => wait(5).then(() => map.get(k) ?? null),
      setItem: (k, v) => wait(1).then(() => void map.set(k, v)),
      removeItem: (k) => wait(1).then(() => void map.delete(k))
    }
  }
}
const hydratePage = (html: string, setup: () => () => unknown): { el: HTMLElement; warnings: () => string } => {
  const el = document.createElement('div')
  el.innerHTML = html
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  createSSRApp(defineComponent({ setup: setup as never })).mount(el)
  finishHydration()
  return { el, warnings: () => [...warn.mock.calls, ...error.mock.calls].flat().join(' ') }
}
beforeEach(() => {
  vi.restoreAllMocks()
  resetNuxtApp()
  localStorage.clear()
  document.cookie = 'theme=; max-age=0; path=/'
})

describe('an async storage', () => {
  it('wins over the payload', async () => {
    const { storage, map } = slow({ locale: '"fr"' })
    seed('locale', 'it')
    const [locale] = useSmartState('en', { persist: true, storageKey: 'locale', storage })
    await wait(30)
    expect(locale.value).toBe('fr')
    expect(map.get('locale')).toBe('"fr"')
  })
  it('that holds nothing takes the payload', async () => {
    const { storage } = slow()
    seed('locale', 'it')
    const [locale] = useSmartState('en', { persist: true, storageKey: 'locale', storage })
    await wait(30)
    expect(locale.value).toBe('it')
  })
  it('does not undo what the user set meanwhile', async () => {
    const { storage } = slow()
    seed('locale', 'it')
    const [locale, set] = useSmartState('en', { persist: true, storageKey: 'locale', storage })
    set('de')
    await wait(30)
    expect(locale.value).toBe('de')
  })
})

it('a page from an swr cache, rendered without the cookie, hydrates as it is and then shows the cookie', async () => {
  resetNuxtApp({ hydrating: true })
  document.cookie = `theme=${encodeURIComponent('"dark"')}; path=/`
  seed('theme', 'light') // what the cached page rendered
  const { el, warnings } = hydratePage('<p>light</p>', () => {
    const [theme] = useSmartState('light', { persist: true, storageKey: 'theme', storage: useCookieStorage() })
    return () => h('p', theme.value)
  })
  await nextTick()
  expect(warnings()).not.toMatch(/ydration/)
  expect(el.textContent).toBe('dark')
})

it('a second caller of a key brings its options', () => {
  const onError = vi.fn()
  const full = (): never => {
    throw new Error('quota')
  }
  const storage = { getItem: () => null, setItem: full, removeItem: full }
  useSmartState('a', { persist: true, storageKey: 'opts', storage })
  const [, set] = useSmartState('a', { persist: true, storageKey: 'opts', storage, onError })
  set('b')
  expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'quota' }), 'write')
})

it('the storage key may be a ref', async () => {
  localStorage.setItem('draft:2', '"two"')
  const id = ref(1)
  let state!: ReturnType<typeof useSmartState<string>>
  const app = createApp(
    defineComponent({
      setup() {
        state = useSmartState('', { persist: true, storageKey: () => `draft:${id.value}` })
        return () => null
      }
    })
  )
  app.mount(document.createElement('div'))
  state[1]('one')
  id.value = 2
  expect(state[0].value).toBe('two')
  expect(getSmartState('draft:1')).toBe('one')
  app.unmount()
})

it('module options left null count as not given, and the prefix is applied', () => {
  resetNuxtApp({ smartState: { defaults: { ttl: null, persist: true }, cookie: {}, prefix: 'app:' } })
  const [, set] = useSmartState('a', { storageKey: 'pre' })
  set('b')
  expect(localStorage.getItem('app:pre')).toBe('"b"')
})
