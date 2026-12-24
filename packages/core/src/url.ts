// @smart-state/core/url: states in the page's URL, to share and bookmark.
import { decodeStored, isPromise, json, type DecodeOptions, type Serializer, type StorageLike } from './envelope'
import { refreshStorage } from './keyed'
import { registry } from './registry'

export interface UrlStorageOptions {
  /** `search` (default): `?filter=…`; `hash`: `#filter=…`, never sent to the server. */
  in?: 'search' | 'hash'
  /** `replace` (default) keeps the history as it is; `push` makes every write a step back undoes. */
  history?: 'replace' | 'push'
}

const paramsOf = (url: URL, part: 'search' | 'hash'): URLSearchParams =>
  new URLSearchParams(part === 'search' ? url.search : url.hash.slice(1))

const storages = new Map<string, StorageLike>()

/**
 * A storage on the URL's query string (or hash). Back, forward and a link
 * that changes the hash are followed. A router that rewrites the URL itself
 * can say so with `urlChanged()`. Without a `location` (the server) reads
 * return null: use `readSmartUrl` there.
 */
export function urlStorage(options: UrlStorageOptions = {}): StorageLike {
  const { in: part = 'search', history: mode = 'replace' } = options
  const id = `${part}:${mode}`
  const existing = storages.get(id)
  if (existing) return existing
  const write = (key: string, value: string | null): void => {
    if (typeof location === 'undefined') return
    const url = new URL(location.href)
    // only our own parameter is written again: the others stay as they were typed
    const mine = value === null ? [] : [new URLSearchParams([[key, value]]).toString()]
    const pairs = url[part].slice(1).split('&').flatMap((pair) => (new URLSearchParams(pair).has(key) ? mine.splice(0) : pair || []))
    url[part] = [...pairs, ...mine].join('&')
    if (url.href === location.href) return
    // the router's own state object stays: Next.js and Vue Router keep theirs there
    if (mode === 'push') history.pushState(history.state, '', url)
    else history.replaceState(history.state, '', url)
  }
  const storage: StorageLike = {
    name: `url:${part}`,
    getItem: (key) => (typeof location === 'undefined' ? null : paramsOf(new URL(location.href), part).get(key)),
    setItem: write,
    removeItem: (key) => write(key, null)
  }
  if (typeof window !== 'undefined' && storages.size === 0) {
    window.addEventListener('popstate', urlChanged)
    window.addEventListener('hashchange', urlChanged)
  }
  storages.set(id, storage)
  return storage
}

/** Tell the states in the URL that a router changed it. */
export const urlChanged = (): void => storages.forEach(refreshStorage)

/**
 * A serializer for readable URLs: strings are written bare (`?tab=orders`,
 * not `?tab="orders"`), everything else as JSON. A string that would read
 * back as something else (`"12"`, `"true"`) keeps its quotes.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const bare: Serializer<any> = {
  write: (value) => {
    if (typeof value !== 'string') return json.write(value)
    try {
      JSON.parse(value)
      return json.write(value)
    } catch {
      return value
    }
  },
  read: (raw) => {
    try {
      return JSON.parse(raw) as unknown
    } catch {
      return raw
    }
  }
}

/**
 * Read a value `urlStorage` wrote, on the server, from the request's URL.
 * Undefined when it is missing or invalid. Anyone can write a URL: give a
 * `schema` or `parse`.
 */
export function readSmartUrl<T>(url: string | URL, storageKey: string, options: DecodeOptions<T> = {}): T | undefined {
  try {
    // a base for the path-only URLs of Node requests
    const raw = new URL(url, 'http://localhost').searchParams.get((registry.config.prefix ?? '') + storageKey)
    if (raw === null) return undefined
    const decoded = decodeStored(raw, options, storageKey)
    if (!isPromise(decoded)) return decoded.value
    decoded.catch(() => undefined)
    return undefined
  } catch {
    return undefined
  }
}
