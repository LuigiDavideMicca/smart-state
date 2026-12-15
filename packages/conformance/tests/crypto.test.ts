// An encrypted state with the wrong key falls back instead of throwing.
import { createSmartState } from '@smart-state/core'
import { encrypted } from '@smart-state/core/crypto'
import { expect, it, vi } from 'vitest'

const key = (): Promise<CryptoKey> =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

it('encrypted round-trips through localStorage', async () => {
  const k = await key()
  const first = createSmartState('initial', { persist: true, storageKey: 'crypto-1', serializer: encrypted({ key: k }) })
  first.set('secret')
  await first.flush()
  expect(localStorage.getItem('crypto-1')).not.toContain('secret')
  first.destroy()
  const second = createSmartState('initial', { persist: true, storageKey: 'crypto-1', serializer: encrypted({ key: k }) })
  await second.rehydrate()
  expect(second.get()).toBe('secret')
  second.destroy()
})

it('a value encrypted with another key falls back and reports', async () => {
  const writer = createSmartState('initial', { persist: true, storageKey: 'crypto-2', serializer: encrypted({ key: await key() }) })
  writer.set('secret')
  await writer.flush()
  writer.destroy()
  const onError = vi.fn()
  const reader = createSmartState('initial', {
    persist: true,
    storageKey: 'crypto-2',
    serializer: encrypted({ key: await key() }),
    onError
  })
  await reader.rehydrate()
  expect(reader.get()).toBe('initial')
  expect(onError).toHaveBeenCalledWith(expect.anything(), 'read')
  reader.destroy()
})
