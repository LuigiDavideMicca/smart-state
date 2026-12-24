// What 1.1 fixed and added in the Vue binding.
import { getSmartState, setSmartState, type AsyncStorageLike } from '@smart-state/core'
import { peekSmartState, resetStores } from '@smart-state/core/internal'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, createSSRApp, defineComponent, effectScope, h, nextTick, onMounted, ref } from 'vue'
import { shallowEqual, useSmartHydrated, useSmartSelector, useState } from '../src/index'

const run = <R,>(fn: () => R): R => effectScope().run(fn)!
const slow = (seed: Record<string, string>): { map: Map<string, string>; storage: AsyncStorageLike } => {
  const map = new Map(Object.entries(seed))
  const later = <R,>(fn: () => R): Promise<R> => new Promise((resolve) => setTimeout(() => resolve(fn()), 5))
  return {
    map,
    storage: {
      getItem: (k) => later(() => map.get(k) ?? null),
      setItem: (k, v) => later(() => void map.set(k, v)),
      removeItem: (k) => later(() => void map.delete(k))
    }
  }
}
beforeEach(() => {
  resetStores()
  localStorage.clear()
})

describe('writes reach the store at once', () => {
  it('the setter is seen by key and by flush() in the same tick', async () => {
    const [, set, { flush }] = run(() => useState(0, { persist: true, storageKey: 'a', writeDebounce: 1000 }))
    set(5)
    expect(getSmartState('a')).toBe(5)
    await flush()
    expect(localStorage.getItem('a')).toBe('5')
  })
  it('flush() takes an assignment and a nested edit no watcher has seen', async () => {
    const [state, , { flush }] = run(() => useState({ n: 0 }, { persist: true, storageKey: 'b', deepWatch: true }))
    state.value.n = 1
    await flush()
    expect(localStorage.getItem('b')).toBe('{"n":1}')
    state.value = { n: 2 }
    await flush()
    expect(localStorage.getItem('b')).toBe('{"n":2}')
  })
  it('two updaters of one tick add up, and one before an async storage answers is kept', async () => {
    const { storage, map } = slow({ c: '41' })
    const [state, set, { whenHydrated, flush }] = run(() => useState(0, { persist: true, storageKey: 'c', storage }))
    set((n) => n + 1)
    set((n) => n + 1)
    expect(state.value).toBe(2)
    await whenHydrated()
    await flush()
    expect(state.value).toBe(43)
    expect(map.get('c')).toBe('43')
  })
  it('a function as initial value runs once', () => {
    const init = vi.fn(() => ({ n: 1 }))
    const [state, set, { reset }] = run(() => useState(init))
    set({ n: 2 })
    reset()
    expect(state.value).toEqual({ n: 1 })
    expect(init).toHaveBeenCalledTimes(1)
  })
})

describe('a reactive key', () => {
  it('that starts empty persists once it has a value', async () => {
    const user = ref('')
    localStorage.setItem('draft:7', '"kept"')
    const [state, set] = run(() => useState('', { persist: true, storageKey: () => user.value && `draft:${user.value}` }))
    set('typed')
    expect(localStorage.length).toBe(1)
    user.value = '7'
    expect(state.value).toBe('kept')
    set('new')
    expect(localStorage.getItem('draft:7')).toBe('"new"')
  })
})

describe('nested edits', () => {
  it('stringify the state twice at most per edit', async () => {
    const [state] = run(() => useState({ items: [1] }, { persist: true, storageKey: 'd', deepWatch: true }))
    const stringify = vi.spyOn(JSON, 'stringify')
    state.value.items.push(2)
    await nextTick()
    expect(localStorage.getItem('d')).toBe('{"items":[1,2]}')
    expect(stringify.mock.calls.length).toBeLessThanOrEqual(2)
    vi.restoreAllMocks()
  })
  it('made in the tick of a set are not lost', async () => {
    const [state, set] = run(() => useState({ n: 0, m: 0 }, { persist: true, storageKey: 'e', deepWatch: true }))
    set({ n: 1, m: 0 })
    state.value.m = 1
    await nextTick()
    expect(localStorage.getItem('e')).toBe('{"n":1,"m":1}')
  })
})

describe('hydration', () => {
  const hydrate = (html: string, setup: () => () => unknown): { el: HTMLElement; app: ReturnType<typeof createSSRApp>; warnings: string } => {
    const el = document.createElement('div')
    el.innerHTML = html
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = createSSRApp(defineComponent({ setup: setup as never }))
    app.mount(el)
    const warnings = [...warn.mock.calls, ...err.mock.calls].flat().join(' ')
    vi.restoreAllMocks()
    return { el, app, warnings }
  }
  it('a selector renders what the server did, then its slice', async () => {
    localStorage.setItem('f', '{"n":7}')
    run(() => useState({ n: 0 }, { persist: true, storageKey: 'f' }))
    const { el, warnings } = hydrate('<p>none</p>', () => {
      const n = useSmartSelector<{ n: number }, unknown>('f', (v) => v?.n ?? 'none')
      return () => h('p', String(n.value))
    })
    expect(warnings).not.toMatch(/ydration/)
    await nextTick()
    expect(el.textContent).toBe('7')
  })
  it('an updater from onMounted works on the stored value', async () => {
    localStorage.setItem('g', '41')
    const { el } = hydrate('<p>0</p>', () => {
      let set!: (next: (n: number) => number) => void
      onMounted(() => set((n) => n + 1)) // registered before the state's own
      const [n, setN] = useState(0, { persist: true, storageKey: 'g' })
      set = setN
      return () => h('p', n.value)
    })
    await nextTick()
    expect(el.textContent).toBe('42')
    expect(localStorage.getItem('g')).toBe('42')
  })
  it('hydrated() is reactive', async () => {
    const { storage } = slow({ h: '1' })
    const [ready, byKey, controls] = run(() => {
      const [, , c] = useState(0, { persist: true, storageKey: 'h', storage })
      return [computed(() => c.hydrated()), useSmartHydrated('h'), c] as const
    })
    expect([ready.value, byKey.value]).toEqual([false, false])
    await controls.whenHydrated()
    expect([ready.value, byKey.value]).toEqual([true, true])
  })
  it('a state whose component is dropped before mounting is let go', () => {
    const scope = effectScope()
    scope.run(() => useState(0, { persist: true, storageKey: 'i' }))
    scope.stop()
    expect(peekSmartState('i')).toBeUndefined()
  })
})

it('a selector that builds an object changes only with its fields', () => {
  const [, set] = run(() => useState({ a: 1, b: 1 }, { persist: true, storageKey: 'j' }))
  const slice = run(() => useSmartSelector<{ a: number }, { a?: number }>('j', (v) => ({ a: v?.a }) as { a?: number }, shallowEqual))
  const first = slice.value
  set({ a: 1, b: 2 })
  expect(slice.value).toBe(first)
  setSmartState('j', { a: 2, b: 2 })
  expect(slice.value).toEqual({ a: 2 })
})
