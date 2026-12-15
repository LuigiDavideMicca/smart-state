// encrypted(): AES-GCM over WebCrypto, as a serializer.
import { describe, expect, it } from 'bun:test'
import { deriveKey, encrypted } from '../src/crypto'

const key = (): Promise<CryptoKey> =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

describe('encrypted', () => {
  it('round-trips a value', async () => {
    const serializer = encrypted<{ card: string }>({ key: await key() })
    const stored = await serializer.write({ card: 'secret' })
    expect(await serializer.read(stored)).toEqual({ card: 'secret' })
  })

  it('stored text is not the plain value', async () => {
    const serializer = encrypted<string>({ key: await key() })
    const stored = await serializer.write('secret')
    expect(stored.startsWith('enc1:')).toBe(true)
    expect(stored).not.toContain('secret')
    expect(await serializer.write('secret')).not.toBe(stored)
  })

  it('a lazy key is asked for once', async () => {
    let asked = 0
    const lazy = async (): Promise<CryptoKey> => (asked++, key())
    const serializer = encrypted<number>({ key: lazy })
    await serializer.read(await serializer.write(1))
    expect(asked).toBe(1)
  })

  it('another key cannot read it', async () => {
    const stored = await encrypted<string>({ key: await key() }).write('secret')
    expect(encrypted<string>({ key: await key() }).read(stored)).rejects.toThrow()
  })

  it('deriveKey is deterministic for passphrase and salt', async () => {
    const stored = await encrypted<string>({ key: await deriveKey('correct horse', 'salt-1') }).write('x')
    expect(await encrypted<string>({ key: await deriveKey('correct horse', 'salt-1') }).read(stored)).toBe('x')
    expect(encrypted<string>({ key: await deriveKey('correct horse', 'salt-2') }).read(stored)).rejects.toThrow()
  })
})
