import { decodeStored, isPromise, type DecodeOptions, type StorageLike } from './envelope'
import { registry } from './registry'

export interface CookieStorageOptions {
  /** Days until the cookie expires. Default: 365. */
  days?: number
  /** Cookie path. Default: `/`. */
  path?: string
  /** Cookie domain, e.g. `.example.com` to share it with subdomains. Default: the current host. */
  domain?: string
  /** SameSite attribute. Default: `lax`. */
  sameSite?: 'lax' | 'strict' | 'none'
  /** Seconds until the cookie expires; wins over `days`. */
  maxAge?: number
  /** Partitioned attribute (CHIPS), for a page embedded in other sites; implies Secure. */
  partitioned?: boolean
  /** Secure attribute. Default: false, and always on with `sameSite: 'none'`. */
  secure?: boolean
}

/** What browsers keep at most for a cookie's name and value together. */
export const COOKIE_LIMIT = 4096

/** The value of one cookie in a `Cookie` header or `document.cookie`, URI-decoded. */
export const cookieValue = (cookies: string, key: string): string | null => {
  const prefix = `${encodeURIComponent(key)}=`
  for (const part of cookies.split(';')) {
    const cookie = part.trim()
    if (!cookie.startsWith(prefix)) continue
    try {
      return decodeURIComponent(cookie.slice(prefix.length))
    } catch {
      // a cookie someone else wrote with a bare % is not ours to read
      return null
    }
  }
  return null
}

// One storage per set of options: same-tab instances of a key find each other
// through their storage object, and two `cookieStorage()` calls (say, in a
// composable used by two components) must give the same one.
const storages = new Map<string, StorageLike>()

/**
 * A `StorageLike` over `document.cookie`, so the server can read the value too
 * (see `readSmartCookie`). SSR-safe: without a `document`, reads return null
 * and writes no-op. A value over the 4 KB cookie limit throws, so `onError`
 * reports it instead of the browser dropping it without a word.
 */
export function cookieStorage(options: CookieStorageOptions = {}): StorageLike {
  const { days = 365, path = '/', domain, sameSite = 'lax', secure = false, maxAge = days * 86_400, partitioned = false } = options
  const id = JSON.stringify([maxAge, path, domain, sameSite, secure, partitioned])
  const existing = storages.get(id)
  if (existing) return existing

  const write = (key: string, value: string, expires: Date): void => {
    if (typeof document === 'undefined') return
    const pair = `${encodeURIComponent(key)}=${encodeURIComponent(value)}`
    if (pair.length > COOKIE_LIMIT) {
      throw new Error(`cookie "${key}" is ${pair.length} bytes, over the ${COOKIE_LIMIT}-byte limit`)
    }
    document.cookie =
      `${pair}; expires=${expires.toUTCString()}; path=${path}` +
      `${domain ? `; domain=${domain}` : ''}; samesite=${sameSite}` +
      `${secure || partitioned || sameSite === 'none' ? '; secure' : ''}${partitioned ? '; partitioned' : ''}`
  }

  const storage: StorageLike = {
    // one cookie jar: the attributes differ, the value a key reads does not
    name: 'cookie',
    getItem: (key) => (typeof document === 'undefined' ? null : cookieValue(document.cookie, key)),
    setItem: (key, value) => write(key, value, new Date(Date.now() + maxAge * 1000)),
    removeItem: (key) => write(key, '', new Date(0))
  }
  storages.set(id, storage)
  return storage
}

/**
 * Read a value written by `cookieStorage`, on the server, from a raw `Cookie`
 * request header. Understands the ttl/version envelope and runs the same
 * `serializer`/`version`/`migrate`/`schema`/`parse` pipeline as the stores.
 * Returns undefined when the cookie is missing, expired or invalid, and when
 * a step of the pipeline is async: use `readCookieAsync` then.
 */
export function readCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): T | undefined {
  const raw = cookieHeader ? cookieValue(cookieHeader, (registry.config.prefix ?? '') + storageKey) : null
  if (raw === null) return undefined
  try {
    const decoded = decodeStored(raw, options, storageKey)
    if (!isPromise(decoded)) return decoded.value
    decoded.catch(() => undefined)
    console.warn(`[smart-state] "${storageKey}" decodes async: use readSmartCookieAsync`)
    return undefined
  } catch {
    return undefined
  }
}

/** `readCookie` for a pipeline with async steps (or any): resolves to the value. */
export async function readCookieAsync<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): Promise<T | undefined> {
  const raw = cookieHeader ? cookieValue(cookieHeader, (registry.config.prefix ?? '') + storageKey) : null
  if (raw === null) return undefined
  try {
    return (await decodeStored(raw, options, storageKey)).value
  } catch {
    return undefined
  }
}
