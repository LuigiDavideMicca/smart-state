// The 1.0 features of the core, through every binding: async storage, the
// hydration race, partialize, richJson, encryption and devtools.
import { type AsyncStorageLike } from '@smart-state/core'
import { encrypted } from '@smart-state/core/crypto'
import { connectDevtools } from '@smart-state/core/devtools'
import { richJson } from '@smart-state/core/serializers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { adapters } from './adapters'

let counter = 0
const freshKey = (): string => `features-${++counter}`
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 200 && !check(); i++) await wait(5)
}
const key = (): Promise<CryptoKey> =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

const slow = (seed: Record<string, string> = {}): { storage: AsyncStorageLike; map: Map<string, string> } => {
  const map = new Map(Object.entries(seed))
  const later = <T,>(value: () => T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value()), 10))
  return {
    map,
    storage: {
      getItem: (k) => later(() => map.get(k) ?? null),
      setItem: (k, v) => later(() => void map.set(k, v)),
      removeItem: (k) => later(() => void map.delete(k))
    }
  }
}

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__REDUX_DEVTOOLS_EXTENSION__
  vi.restoreAllMocks()
})

for (const adapter of adapters) {
  describe(adapter.name, () => {
    it('async storage hydrates', async () => {
      const k = freshKey()
      const { storage } = slow({ [k]: '"stored"' })
      const mounted = adapter.mount('initial', { persist: true, storageKey: k, storage })
      await until(() => mounted.get() === 'stored')
      expect(mounted.get()).toBe('stored')
      await mounted.unmount()
    })

    it('a set before hydration wins', async () => {
      const k = freshKey()
      const { storage, map } = slow({ [k]: '"theirs"' })
      const mounted = adapter.mount('initial', { persist: true, storageKey: k, storage })
      await mounted.set('mine')
      await wait(40)
      await mounted.flush()
      await wait(20)
      expect(mounted.get()).toBe('mine')
      expect(map.get(k)).toBe('"mine"')
      await mounted.unmount()
    })

    it('partialize', async () => {
      const k = freshKey()
      const mounted = adapter.mount({ name: '', draft: '' }, {
        persist: true,
        storageKey: k,
        partialize: ({ name }) => ({ name })
      })
      await mounted.set({ name: 'Ada', draft: 'unsent' })
      await mounted.settle()
      expect(JSON.parse(localStorage.getItem(k)!)).toEqual({ name: 'Ada' })
      await mounted.unmount()
    })

    it('richJson', async () => {
      const k = freshKey()
      const at = new Date('2026-12-15T00:00:00.000Z')
      const mounted = adapter.mount({ at: new Date(0), tags: new Set<string>() }, { persist: true, storageKey: k, serializer: richJson })
      await mounted.set({ at, tags: new Set(['a']) })
      await mounted.settle()
      expect(richJson.read(localStorage.getItem(k)!)).toEqual({ at, tags: new Set(['a']) })
      await mounted.unmount()
    })

    it('encrypted round-trips', async () => {
      const k = freshKey()
      const serializer = encrypted<string>({ key: await key() })
      const mounted = adapter.mount('initial', { persist: true, storageKey: k, serializer })
      await mounted.set('secret')
      await mounted.flush()
      await until(() => localStorage.getItem(k) !== null)
      expect(localStorage.getItem(k)).not.toContain('secret')
      expect(await serializer.read(localStorage.getItem(k)!)).toBe('secret')
      await mounted.unmount()
    })

    it('a value encrypted with another key falls back and reports', async () => {
      const k = freshKey()
      localStorage.setItem(k, await encrypted<string>({ key: await key() }).write('secret'))
      const onError = vi.fn()
      const mounted = adapter.mount('initial', { persist: true, storageKey: k, serializer: encrypted({ key: await key() }), onError })
      await until(() => onError.mock.calls.length > 0)
      expect(mounted.get()).toBe('initial')
      expect(onError).toHaveBeenCalledWith(expect.anything(), 'read')
      await mounted.unmount()
    })

    it('devtools sees a set', async () => {
      const sent: string[] = []
      ;(window as unknown as Record<string, unknown>).__REDUX_DEVTOOLS_EXTENSION__ = {
        connect: () => ({ init: () => {}, send: (action: { type: string }) => void sent.push(action.type), subscribe: () => {} })
      }
      const disconnect = connectDevtools()
      const k = freshKey()
      const mounted = adapter.mount(0, { persist: true, storageKey: k })
      await mounted.set(1)
      await mounted.settle()
      expect(sent).toContain(`set ${k}`)
      disconnect()
      await mounted.unmount()
    })
  })
}
