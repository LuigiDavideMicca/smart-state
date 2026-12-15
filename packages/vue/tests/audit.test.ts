import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useState } from '../src/useState'
import { cookieStorage, readSmartCookie } from '../src/cookieStorage'

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim()
    if (name) document.cookie = `${name}=; expires=${new Date(0).toUTCString()}; path=/`
  }
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** Delivers like the real thing: asynchronously, to every other channel of the name, same tab included. */
class AsyncBroadcastChannel {
  static instances: AsyncBroadcastChannel[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  closed = false
  constructor(readonly name: string) {
    AsyncBroadcastChannel.instances.push(this)
  }
  postMessage(data: unknown) {
    for (const other of AsyncBroadcastChannel.instances) {
      if (other === this || other.closed || other.name !== this.name) continue
      setTimeout(() => !other.closed && other.onmessage?.({ data }), 0)
    }
  }
  close() {
    this.closed = true
  }
}

describe('broadcast instances in one tab', () => {
  beforeEach(() => {
    AsyncBroadcastChannel.instances = []
    vi.stubGlobal('BroadcastChannel', AsyncBroadcastChannel)
  })

  it('do not revert each other with their own late echo', async () => {
    const opts = { persist: true, storageKey: 'bc-race', syncTabs: 'broadcast' } as const
    const [a, setA] = useState(0, opts)
    const [b, setB] = useState(0, opts)
    setA(1)
    await nextTick()
    setB(2)
    await nextTick()
    await tick(10)
    expect([a.value, b.value, localStorage.getItem('bc-race')]).toEqual([2, 2, '2'])
  })

  it('share one channel per key, closed with the last instance', () => {
    const opts = { persist: true, storageKey: 'bc-shared', syncTabs: 'broadcast' } as const
    const first = effectScope()
    const second = effectScope()
    first.run(() => useState(0, opts))
    second.run(() => useState(0, opts))
    expect(AsyncBroadcastChannel.instances).toHaveLength(1)
    first.stop()
    expect(AsyncBroadcastChannel.instances[0]!.closed).toBe(false)
    second.stop()
    expect(AsyncBroadcastChannel.instances[0]!.closed).toBe(true)
  })

  it('still receive what another tab posts', async () => {
    const opts = { persist: true, storageKey: 'bc-remote', syncTabs: 'broadcast' } as const
    const [a] = useState(0, opts)
    const [b] = useState(0, opts)
    new AsyncBroadcastChannel('vss:bc-remote').postMessage('7')
    await tick(10)
    expect([a.value, b.value]).toEqual([7, 7])
  })
})

describe('debounced peers', () => {
  it('a new instance sees a peer edit that is still waiting for its debounced write', async () => {
    const [, setA] = useState('a', { persist: true, storageKey: 'deb-new', writeDebounce: 200 })
    setA('typed')
    await nextTick()
    const [b] = useState('a', { persist: true, storageKey: 'deb-new', writeDebounce: 200 })
    expect(b.value).toBe('typed')
  })
})

describe('same-tab peer bookkeeping', () => {
  it('a debounced edit of a peer survives a new instance editing right away', async () => {
    const [a, setA] = useState('a', { persist: true, storageKey: 'deb-edit', writeDebounce: 200 })
    setA('typed')
    await nextTick()
    const [b, setB] = useState('a', { persist: true, storageKey: 'deb-edit' })
    setB(`${b.value}!`)
    await nextTick()
    // one store per key: its writeDebounce applies to b's edit too
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect([a.value, b.value, localStorage.getItem('deb-edit')]).toEqual(['typed!', 'typed!', '"typed!"'])
  })
})

describe('cookieStorage', () => {
  it('two instances built with separate cookieStorage() calls stay in sync', async () => {
    const [a, setA] = useState('light', { persist: true, storageKey: 'theme', storage: cookieStorage() })
    const [b] = useState('light', { persist: true, storageKey: 'theme', storage: cookieStorage() })
    setA('dark')
    await nextTick()
    expect(b.value).toBe('dark')
    expect(a.value).toBe('dark')
  })

  it('reports a value over the 4 KB cookie limit instead of losing it silently', async () => {
    const onError = vi.fn()
    const [, set] = useState('', {
      persist: true,
      storageKey: 'big',
      storage: cookieStorage(),
      onError
    })
    set('x'.repeat(5000))
    await nextTick()
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 'write')
  })

  it('writes the domain attribute when given', () => {
    const writes: string[] = []
    vi.spyOn(document, 'cookie', 'set').mockImplementation((v: string) => {
      writes.push(v)
    })
    const storage = cookieStorage({ domain: '.example.com' })
    storage.setItem('k', 'v')
    storage.removeItem('k')
    expect(writes).toHaveLength(2)
    for (const w of writes) expect(w).toContain('; domain=.example.com')
  })
})

describe('serialization work', () => {
  const counting = () => {
    const calls = { read: 0, write: 0 }
    return {
      calls,
      serializer: {
        read: (raw: string) => (calls.read++, JSON.parse(raw)),
        write: (value: unknown) => (calls.write++, JSON.stringify(value))
      }
    }
  }

  it('an edit is serialized once, with a peer receiving it once more', async () => {
    const { calls, serializer } = counting()
    const [, set] = useState({ n: 0 }, { persist: true, storageKey: 'ser-1', serializer, ttl: 1000 })
    useState({ n: 0 }, { persist: true, storageKey: 'ser-1', serializer, ttl: 1000 })
    calls.write = 0
    calls.read = 0
    set({ n: 1 })
    await nextTick()
    // one store for both instances: one write, and nothing to decode
    expect(calls).toEqual({ read: 0, write: 1 })
  })

  it('a plain JSON value is parsed once when read', () => {
    localStorage.setItem('ser-2', '{"n":1}')
    const parse = vi.spyOn(JSON, 'parse')
    useState({ n: 0 }, { persist: true, storageKey: 'ser-2' })
    expect(parse).toHaveBeenCalledTimes(1)
  })
})

describe('disposal', () => {
  it('a value set in the same tick as the scope is stopped is persisted', async () => {
    const scope = effectScope()
    let set!: (v: number) => void
    scope.run(() => {
      ;[, set] = useState(0, { persist: true, storageKey: 'dispose-1' })
    })
    set(5)
    scope.stop()
    await nextTick()
    expect(localStorage.getItem('dispose-1')).toBe('5')
  })

  it('a value that arrived from outside is still not written back at disposal', () => {
    localStorage.setItem('dispose-2', '"stored"')
    const scope = effectScope()
    scope.run(() => {
      useState('a', { persist: true, storageKey: 'dispose-2', syncTabs: true })
    })
    localStorage.removeItem('dispose-2')
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'dispose-2', newValue: null, storageArea: localStorage })
    )
    scope.stop()
    expect(localStorage.getItem('dispose-2')).toBeNull()
  })
})

describe('ttl expiry', () => {
  it('an expired entry is deleted when read', () => {
    localStorage.setItem('ttl-1', JSON.stringify({ __vss: 1, value: '"old"', expires: Date.now() - 1 }))
    const [v] = useState('init', { persist: true, storageKey: 'ttl-1', ttl: 1000 })
    expect(v.value).toBe('init')
    expect(localStorage.getItem('ttl-1')).toBeNull()
  })

  it('a value past its ttl falls back to the initial value in an open tab', async () => {
    const [v, set] = useState('init', { persist: true, storageKey: 'ttl-2', ttl: 40 })
    set('secret')
    await nextTick()
    expect(localStorage.getItem('ttl-2')).not.toBeNull()
    await tick(80)
    expect(v.value).toBe('init')
    expect(localStorage.getItem('ttl-2')).toBeNull()
  })

  it('a renewal written by another tab keeps the value', async () => {
    // fake timers: with real ones, a loaded machine ran the expiry before
    // the renewal was written
    vi.useFakeTimers()
    const [v, set] = useState('init', { persist: true, storageKey: 'ttl-3', ttl: 60 })
    set('kept')
    await nextTick()
    vi.advanceTimersByTime(30)
    localStorage.setItem('ttl-3', JSON.stringify({ __vss: 1, value: '"renewed"', expires: Date.now() + 60 }))
    vi.advanceTimersByTime(50)
    await nextTick()
    expect(v.value).toBe('renewed')
    expect(localStorage.getItem('ttl-3')).not.toBeNull()
    vi.useRealTimers()
  })

  it('stops the expiry timer with the scope', async () => {
    const scope = effectScope()
    let v!: { value: string }
    scope.run(() => {
      const [state, set] = useState('init', { persist: true, storageKey: 'ttl-4', ttl: 30 })
      v = state
      set('x')
    })
    await nextTick()
    scope.stop()
    await tick(60)
    expect(v.value).toBe('x')
  })
})

describe('readSmartCookie', () => {
  it('reads what cookieStorage wrote, envelope and all, from a Cookie header', async () => {
    const [, set] = useState({ theme: 'light' }, {
      persist: true,
      storageKey: 'prefs cookie',
      storage: cookieStorage(),
      version: 2,
      ttl: 60_000
    })
    set({ theme: 'dark' })
    await nextTick()
    const header = `other=1; ${document.cookie}`
    expect(readSmartCookie(header, 'prefs cookie', { version: 2 })).toEqual({ theme: 'dark' })
  })

  it('returns undefined when missing, expired, outdated or invalid', () => {
    const cookie = (value: unknown) => `k=${encodeURIComponent(typeof value === 'string' ? value : JSON.stringify(value))}`
    expect(readSmartCookie(undefined, 'k')).toBeUndefined()
    expect(readSmartCookie('a=1', 'k')).toBeUndefined()
    expect(readSmartCookie(cookie({ __vss: 1, value: '1', expires: Date.now() - 1 }), 'k')).toBeUndefined()
    expect(readSmartCookie(cookie({ __vss: 1, value: '1', v: 1 }), 'k', { version: 2 })).toBeUndefined()
    expect(readSmartCookie(cookie('{oops'), 'k')).toBeUndefined()
    const parse = (v: unknown) => {
      if (typeof v !== 'number') throw new Error('nope')
      return v
    }
    expect(readSmartCookie(cookie('"x"'), 'k', { parse })).toBeUndefined()
    expect(readSmartCookie(cookie('3'), 'k', { parse })).toBe(3)
    expect(
      readSmartCookie(cookie({ __vss: 1, value: '"old"', v: 1 }), 'k', {
        version: 2,
        migrate: (v) => `${v as string}-migrated`
      })
    ).toBe('old-migrated')
  })
})
