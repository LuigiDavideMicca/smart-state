// indexedDBStorage: an async storage on IndexedDB, synced across tabs over a
// BroadcastChannel (IndexedDB fires no `storage` event).
import 'fake-indexeddb/auto'
import { createSmartState } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'
import { describe, expect, it, vi } from 'vitest'

let counter = 0
const freshKey = (): string => `idb-${++counter}`
const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 5))
}

describe('indexedDBStorage', () => {
  it('idb round-trips a value', async () => {
    const key = freshKey()
    const storage = indexedDBStorage()
    const state = createSmartState('initial', { persist: true, storageKey: key, storage })
    state.set('saved')
    await state.flush()
    expect(await storage.getItem(key)).toBe('"saved"')
    state.destroy()
  })

  it('idb survives a new store instance', async () => {
    const key = freshKey()
    const storage = indexedDBStorage({ dbName: 'survive' })
    const first = createSmartState('initial', { persist: true, storageKey: key, storage })
    first.set('kept')
    await first.flush()
    first.destroy()
    const second = createSmartState('initial', { persist: true, storageKey: key, storage: indexedDBStorage({ dbName: 'survive' }) })
    await second.rehydrate()
    expect(second.get()).toBe('kept')
    second.destroy()
  })

  it('the same options give the same storage', () => {
    expect(indexedDBStorage({ dbName: 'a' })).toBe(indexedDBStorage({ dbName: 'a' }))
    expect(indexedDBStorage({ dbName: 'a' })).not.toBe(indexedDBStorage({ dbName: 'b' }))
  })

  it('idb syncs across tabs through broadcast', async () => {
    const key = freshKey()
    const state = createSmartState('initial', { persist: true, storageKey: key, storage: indexedDBStorage(), syncTabs: true })
    const otherTab = new BroadcastChannel(`vss:idb:smart-state/kv:${key}`)
    const heard: unknown[] = []
    otherTab.onmessage = (event: MessageEvent) => heard.push(event.data)
    state.set('mine')
    await state.flush()
    await until(() => heard.length > 0)
    expect(heard).toEqual(['"mine"'])
    otherTab.postMessage('"theirs"')
    await until(() => state.get() === 'theirs')
    expect(state.get()).toBe('theirs')
    otherTab.close()
    state.destroy()
  })

  it("syncTabs 'storage' with a custom storage warns in dev", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const state = createSmartState(0, { persist: true, storageKey: freshKey(), storage: indexedDBStorage(), syncTabs: 'storage' })
    expect(warn.mock.calls.some(([message]) => String(message).includes("'broadcast'"))).toBe(true)
    warn.mockRestore()
    state.destroy()
  })
})
