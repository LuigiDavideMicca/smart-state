import { tryUseNuxtApp, useRequestEvent } from '#app'
import { cookieStorage, type CookieStorageOptions, type StorageLike } from '@smart-state/vue'
import { configOf, isServer, markServerReadable } from './shared'

/** The request cookies by encoded name, values decoded; the first of a repeated name wins, as browsers send the most specific path first. */
const parseCookies = (header: string | undefined): Map<string, string | null> => {
  const cookies = new Map<string, string | null>()
  if (!header) return cookies
  for (const part of header.split(';')) {
    const trimmed = part.trim()
    const eq = trimmed.indexOf('=')
    if (eq < 1) continue
    const name = trimmed.slice(0, eq)
    if (cookies.has(name)) continue
    let value: string | null
    try {
      value = decodeURIComponent(trimmed.slice(eq + 1))
    } catch {
      value = null
    }
    cookies.set(name, value)
  }
  return cookies
}

/**
 * The parts of a request event used here, on Nitro 2 (h3 v1: node `req`/`res`)
 * and Nitro 3 (h3 v2 and Nuxt's web `RequestEvent`: a web `Request` and response
 * `Headers`). Both carry `context`.
 */
type HeaderValue = string | number | readonly string[] | undefined
interface NodeRequestEvent {
  node: {
    req: { headers: Record<string, string | string[] | undefined> }
    res: {
      getHeader(name: string): HeaderValue
      setHeader(name: string, value: string[]): unknown
      appendHeader?(name: string, value: string): unknown
    }
  }
  context: Record<string, unknown>
}
interface WebRequestEvent {
  req: { headers: Headers }
  res: { headers: Headers }
  context: Record<string, unknown>
}
type RequestEvent = NodeRequestEvent | WebRequestEvent

// an h3 v2 event on node can carry a `node` too, so look for the web request first
const isWebEvent = (event: RequestEvent): event is WebRequestEvent =>
  typeof (event as Partial<WebRequestEvent>).req?.headers?.get === 'function'

const readCookieHeader = (event: RequestEvent): string | undefined => {
  if (isWebEvent(event)) return event.req.headers.get('cookie') ?? undefined
  const header = event.node.req.headers.cookie
  return Array.isArray(header) ? header.join('; ') : header
}

const readSetCookies = (event: RequestEvent): string[] =>
  isWebEvent(event)
    ? event.res.headers.getSetCookie()
    : [event.node.res.getHeader('set-cookie') ?? []].flat().map(String)

const writeSetCookies = (event: RequestEvent, cookies: string[]) => {
  if (isWebEvent(event)) {
    event.res.headers.delete('set-cookie')
    for (const cookie of cookies) event.res.headers.append('set-cookie', cookie)
  } else {
    event.node.res.setHeader('set-cookie', cookies)
  }
}

/** Which cookie a Set-Cookie line sets: name, domain and path, as browsers tell cookies apart. */
const cookieIdentity = (setCookie: string): string => {
  const [pair = '', ...attributes] = setCookie.split(';')
  let domain = ''
  let path = '/'
  for (const attribute of attributes) {
    const eq = attribute.indexOf('=')
    const name = attribute.slice(0, eq).trim().toLowerCase()
    if (name === 'domain') domain = attribute.slice(eq + 1).trim()
    else if (name === 'path') path = attribute.slice(eq + 1).trim()
  }
  return [pair.slice(0, pair.indexOf('=')).trim(), domain, path].join(';')
}

/** Appends a Set-Cookie, replacing one already in the response for the same cookie. */
const appendSetCookie = (event: RequestEvent, name: string, cookie: string) => {
  const existing = readSetCookies(event)
  // the common case, no Set-Cookie for this name yet: append without re-parsing the others
  const prefix = `${name}=`
  if (!existing.some((line) => line.startsWith(prefix))) {
    if (isWebEvent(event)) event.res.headers.append('set-cookie', cookie)
    else if (event.node.res.appendHeader) event.node.res.appendHeader('set-cookie', cookie)
    else writeSetCookies(event, [...existing, cookie])
    return
  }
  const identity = cookieIdentity(cookie)
  writeSetCookies(event, [...existing.filter((line) => cookieIdentity(line) !== identity), cookie])
}

// a header value: no control characters, so an option cannot split the header
const headerSafe = /^[\t\u0020-\u007e\u0080-\u00ff]+$/
const checked = (option: string, value: string): string => {
  if (!headerSafe.test(value)) throw new TypeError(`cookie option ${option} is invalid: ${value}`)
  return value
}

// one storage per options on the client, so same-tab instances of a key find each other
const clientStorages = new Map<string, StorageLike>()

type WrittenCookies = Map<string, string | null>
const writtenIn = (event: RequestEvent): WrittenCookies => {
  const context = event.context as { smartStateCookies?: WrittenCookies }
  return (context.smartStateCookies ??= new Map())
}
// the Cookie header is parsed once per request, not once per read
const requestCookies = (event: RequestEvent): Map<string, string | null> => {
  const context = event.context as { smartStateRequestCookies?: Map<string, string | null> }
  return (context.smartStateRequestCookies ??= parseCookies(readCookieHeader(event)))
}

/**
 * A `StorageLike` over cookies, readable by the server: on the server it reads
 * the request cookies and answers writes with `Set-Cookie`; on the client it is
 * @smart-state/vue's `cookieStorage` (`document.cookie`). Same name and value
 * encoding on both sides, so either can read what the other wrote.
 * Call it during setup (or anywhere with the Nuxt context) on the server.
 * Options not given come from the module's `cookie` options in nuxt.config.
 */
export function useCookieStorage(options: CookieStorageOptions = {}): StorageLike {
  const {
    days = 365,
    path = '/',
    domain,
    sameSite = 'lax',
    secure = false,
    maxAge: lifetime = days * 86_400,
    partitioned = false
  } = { ...configOf(tryUseNuxtApp()).cookie, ...options }

  if (!(import.meta.server ?? isServer)) {
    const id = JSON.stringify([lifetime, path, domain, sameSite, secure, partitioned])
    let storage = clientStorages.get(id)
    if (!storage) {
      storage = markServerReadable(cookieStorage({ maxAge: lifetime, path, sameSite, secure, partitioned, ...(domain && { domain }) }))
      clientStorages.set(id, storage)
    }
    return storage
  }

  // Nuxt types this as a union of Nitro 2's h3 v1 event and Nitro 3's web event;
  // only the parts both share, or that are told apart above, are used
  const event = useRequestEvent() as unknown as RequestEvent | undefined
  const write = (key: string, value: string | null) => {
    if (!event) return
    const name = encodeURIComponent(key)
    const encoded = value === null ? '' : encodeURIComponent(value)
    // like the client: a cookie the browser would drop reaches onError instead
    if (value !== null && name.length + 1 + encoded.length > 4096) {
      throw new Error(`cookie "${key}" is over the 4096-byte limit`)
    }
    const maxAge = value === null ? 0 : Math.round(lifetime)
    const expires = value === null ? new Date(0) : new Date(Date.now() + lifetime * 1000)
    let cookie = `${name}=${encoded}; Max-Age=${maxAge}`
    if (domain) cookie += `; Domain=${checked('domain', domain)}`
    cookie += `; Path=${checked('path', path)}; Expires=${expires.toUTCString()}`
    const site = String(sameSite).toLowerCase()
    if (secure || partitioned || site === 'none') cookie += '; Secure'
    cookie += `; SameSite=${site === 'strict' ? 'Strict' : site === 'none' ? 'None' : 'Lax'}`
    if (partitioned) cookie += '; Partitioned'
    writtenIn(event).set(key, value)
    appendSetCookie(event, name, cookie)
  }

  return markServerReadable({
    // the client's name for it: one state on both sides
    name: 'cookie',
    getItem: (key) => {
      if (!event) return null
      const written = writtenIn(event)
      if (written.has(key)) return written.get(key) ?? null
      return requestCookies(event).get(encodeURIComponent(key)) ?? null
    },
    setItem: (key, value) => write(key, value),
    removeItem: (key) => write(key, null)
  })
}
