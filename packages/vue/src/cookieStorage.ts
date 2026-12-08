import type { StorageLike } from './useState'
import { decodeStored, type DecodeOptions } from './decode'

export type { DecodeOptions } from './decode'

/** The value of one cookie in a `Cookie` header or `document.cookie`, URI-decoded. */
const cookieValue = (cookies: string, key: string): string | null => {
  const prefix = `${encodeURIComponent(key)}=`
  for (const part of cookies.split(';')) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(prefix)) continue
    try {
      return decodeURIComponent(trimmed.slice(prefix.length))
    } catch {
      // a cookie someone else wrote with a bare % is not ours to read
      return null
    }
  }
  return null
}

export interface CookieStorageOptions {
  /** Days until the cookie expires. Defaults to 365. */
  days?: number
  /** Cookie path. Defaults to `/`. */
  path?: string
  /** Cookie domain, e.g. `.example.com` to share it with subdomains. Defaults to the current host. */
  domain?: string
  /** SameSite attribute. Defaults to `lax`. */
  sameSite?: 'lax' | 'strict' | 'none'
  /** Add the Secure attribute (always added with `sameSite: 'none'`). */
  secure?: boolean
}

// One storage per set of options: same-tab instances of a key find each other
// through their storage object, and two `cookieStorage()` calls (say, in a
// composable used by two components) gave two objects, so the instances
// drifted apart.
/** What browsers keep at most for a cookie's name and value together. */
const COOKIE_LIMIT = 4096

const storages = new Map<string, StorageLike>()

/**
 * A `StorageLike` over `document.cookie`, so persisted state travels with
 * requests and SSR can render the real value — no flash of the initial one.
 * SSR-safe: on the server `getItem` returns `null` and writes are no-ops.
 * A value over the 4 KB cookie limit throws, so `onError` reports it.
 */
export function cookieStorage(options: CookieStorageOptions = {}): StorageLike {
  const { days = 365, path = '/', domain, sameSite = 'lax', secure = false } = options
  const id = JSON.stringify([days, path, domain, sameSite, secure])
  const existing = storages.get(id)
  if (existing) return existing

  const write = (key: string, value: string, maxAgeDays: number): void => {
    if (typeof document === 'undefined') return
    const pair = `${encodeURIComponent(key)}=${encodeURIComponent(value)}`
    // the browser drops a larger cookie without a word: say so, through onError
    if (pair.length > COOKIE_LIMIT) {
      throw new Error(`cookie "${key}" is ${pair.length} bytes, over the ${COOKIE_LIMIT}-byte limit`)
    }
    const expires = new Date(Date.now() + maxAgeDays * 86_400_000).toUTCString()
    let cookie = `${pair}; expires=${expires}; path=${path}`
    if (domain) cookie += `; domain=${domain}`
    cookie += `; samesite=${sameSite}`
    if (secure || sameSite === 'none') cookie += '; secure'
    document.cookie = cookie
  }

  const storage: StorageLike = {
    getItem: (key) => (typeof document === 'undefined' ? null : cookieValue(document.cookie, key)),
    setItem: (key, value) => write(key, value, days),
    removeItem: (key) => write(key, '', -1)
  }
  storages.set(id, storage)
  return storage
}

/**
 * Read a value `cookieStorage` wrote, on the server, from the raw `Cookie`
 * request header: the ttl/version envelope and the same `serializer`,
 * `version`/`migrate` and `schema`/`parse` options as `useState`. Pass the
 * result as the initial value and the server renders the persisted value.
 * Returns undefined when the cookie is missing, expired or invalid.
 */
export function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): T | undefined {
  const raw = cookieHeader ? cookieValue(cookieHeader, storageKey) : null
  if (raw === null) return undefined
  try {
    return decodeStored(raw, options, storageKey).value
  } catch {
    return undefined
  }
}
