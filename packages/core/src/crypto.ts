// @smart-state/core/crypto: an encrypting serializer on WebCrypto.
//
// It protects data at rest: a storage dump, a shared machine, a backup. It
// does not protect against script running on the page (XSS): that script
// can use the same key the app uses.
import { json, type Serializer } from './envelope'

export interface EncryptedOptions<T> {
  /** An AES-GCM key, or a function resolving to one (asked for once). */
  key: CryptoKey | (() => Promise<CryptoKey>)
  /**
   * Keys values may still be encrypted with, tried in order when `key` does
   * not open one: a rotation. What is read is encrypted with `key` at the
   * next write.
   */
  previousKeys?: Array<CryptoKey | (() => Promise<CryptoKey>)>
  /**
   * Read values stored before encryption was turned on; they are encrypted at
   * the next write. Off by default: while it is on, whoever can write to the
   * storage can put a plain value there.
   */
  acceptPlaintext?: boolean
  /** What turns the value into the plaintext. Default: JSON. */
  serializer?: Serializer<T>
}

const PREFIX = 'enc1:'
const IV_BYTES = 12

// in chunks: spreading a whole large value as arguments overflows the stack
const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => {
  const native = (Uint8Array as unknown as { fromBase64?: (text: string) => Uint8Array<ArrayBuffer> }).fromBase64
  return native ? native.call(Uint8Array, text) : Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
}

/**
 * A serializer that encrypts with AES-GCM: a fresh 12-byte IV per write, the
 * stored string `enc1:` + base64(iv + ciphertext). Reading with another key
 * fails, and the state falls back to its initial value through `onError`.
 */
export function encrypted<T>(options: EncryptedOptions<T>): Serializer<T> {
  const { serializer = json as Serializer<T> } = options
  const once = (source: CryptoKey | (() => Promise<CryptoKey>)): (() => Promise<CryptoKey>) => {
    let key: Promise<CryptoKey> | undefined
    return () => {
      if (!key) {
        key = typeof source === 'function' ? source() : Promise.resolve(source)
        // a key function that failed (no passphrase yet) is asked again next time
        key.catch(() => (key = undefined))
      }
      return key
    }
  }
  const keyOf = once(options.key)
  const older = (options.previousKeys ?? []).map(once)
  return {
    write: async (value) => {
      const plain = new TextEncoder().encode(await serializer.write(value))
      const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
      const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(), plain))
      const out = new Uint8Array(IV_BYTES + sealed.length)
      out.set(iv)
      out.set(sealed, IV_BYTES)
      return PREFIX + toBase64(out)
    },
    read: async (raw) => {
      if (!raw.startsWith(PREFIX)) {
        if (options.acceptPlaintext) return serializer.read(raw)
        throw new Error('not an encrypted smart-state value')
      }
      const bytes = fromBase64(raw.slice(PREFIX.length))
      const open = async (key: CryptoKey): Promise<ArrayBuffer> =>
        crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, IV_BYTES) }, key, bytes.subarray(IV_BYTES))
      let plain: ArrayBuffer | undefined
      try {
        plain = await open(await keyOf())
      } catch (error) {
        for (const previous of older) {
          plain = await previous().then(open).catch(() => undefined)
          if (plain) break
        }
        if (!plain) throw error
      }
      return serializer.read(new TextDecoder().decode(plain))
    }
  }
}

/** An AES-GCM key from a passphrase and a salt (PBKDF2, SHA-256, 310,000 iterations). */
export async function deriveKey(passphrase: string, salt: string): Promise<CryptoKey> {
  const encoder = new TextEncoder()
  const base = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations: 310_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}
