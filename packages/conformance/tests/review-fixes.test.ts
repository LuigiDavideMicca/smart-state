// Regressions from the final review of 1.0.
import { createSmartState, setSmartState, type AsyncStorageLike } from '@smart-state/core'
import { encrypted } from '@smart-state/core/crypto'
import { describe, expect, it, vi } from 'vitest'

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const slow = (seed: Record<string, string>): { storage: AsyncStorageLike; map: Map<string, string> } => {
  const map = new Map(Object.entries(seed))
  const later = <T,>(value: () => T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value()), 20))
  return {
    map,
    storage: {
      getItem: (k) => later(() => map.get(k) ?? null),
      setItem: (k, v) => later(() => void map.set(k, v)),
      removeItem: (k) => later(() => void map.delete(k))
    }
  }
}

describe('final review', () => {
  it('a set equal to the initial value during hydration still wins', async () => {
    const { storage, map } = slow({ 'rf-theme': '"dark"' })
    const theme = createSmartState('light', { persist: true, storageKey: 'rf-theme', storage })
    theme.get()
    theme.set('light')
    await theme.rehydrate().catch(() => undefined)
    await wait(60)
    await theme.flush()
    expect(theme.get()).toBe('light')
    expect(map.get('rf-theme')).toBe('"light"')
    theme.destroy()
  })

  it('a by-key write to a freed broadcast key reaches other tabs', async () => {
    const { storage } = slow({})
    const state = createSmartState(0, { persist: true, storageKey: 'rf-bykey', storage, syncTabs: true })
    state.destroy()
    const otherTab = new BroadcastChannel('vss:rf-bykey')
    const heard: unknown[] = []
    otherTab.onmessage = (event: MessageEvent) => void heard.push(event.data)
    setSmartState('rf-bykey', 2)
    for (let i = 0; i < 40 && heard.length === 0; i++) await wait(10)
    expect(heard).toEqual(['2'])
    otherTab.close()
  })

  it('encrypted writes a large value', async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    const serializer = encrypted<string>({ key })
    const big = 'x'.repeat(2_000_000)
    expect(await serializer.read(await serializer.write(big))).toBe(big)
  })

  it('a key function that failed once is asked again', async () => {
    let calls = 0
    const key = vi.fn(async () => {
      calls++
      if (calls === 1) throw new Error('no passphrase yet')
      return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    })
    const serializer = encrypted<string>({ key })
    await expect(serializer.write('a')).rejects.toThrow('no passphrase yet')
    expect(await serializer.read(await serializer.write('b'))).toBe('b')
  })
})
