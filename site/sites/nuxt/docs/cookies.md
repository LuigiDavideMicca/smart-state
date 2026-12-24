---
title: useCookieStorage
description: Cookies the server reads from the request and answers with Set-Cookie, on Nitro 2 and 3, and read in server routes too.
group: Server rendering
order: 40
---

`useCookieStorage()` is a storage backend over cookies that the server can read. Pass it as the `storage` of a call and the stored value is rendered on the server, from the request's cookies, instead of arriving after the page mounts.

```vue
<script setup lang="ts">
const [locale, setLocale] = useSmartState('en', {
  persist: true,
  storageKey: 'locale',
  storage: useCookieStorage(),
})
</script>
```

It is auto-imported, and it is a `StorageLike`: `getItem`, `setItem` and `removeItem`, like `localStorage`.

## On the server

- **It reads the request's cookies.** The `Cookie` header is parsed once per request, not once per read.
- **It answers every write with `Set-Cookie`** on the response: a `setState`, an assignment, `reset()` or `clear()` during SSR. See [Writing on the server](/docs/server-writes).
- **It writes a cookie once per response.** A later write for the same name, domain and path replaces the earlier `Set-Cookie`, and every other `Set-Cookie` of the response is left alone.
- **It reads what it wrote.** After a write in the same request, a read gives the new value, not the one the request came with.
- **It needs the request**, so call it where the Nuxt context is available: in `setup`, in a plugin, in route middleware. Without a request it reads nothing and writes nothing.
- **It works on Nitro 2 and Nitro 3**: h3 v1's Node request and response, and h3 v2's web `Request` and response `Headers`.

A write becomes a header like this one, with the attributes in this order: `theme=%22dark%22; Max-Age=31536000; Path=/; Expires=Wed, 08 Dec 2027 09:00:00 GMT; SameSite=Lax`. A removal is the same cookie with an empty value and `Max-Age=0`.

It is never `HttpOnly`: the browser half reads the same cookie through `document.cookie`, so keep secrets out of it. Session tokens belong in a cookie your server sets on its own.

## In the browser

Here it is `@smart-state/vue`'s `cookieStorage()`, over `document.cookie`. Every `useCookieStorage()` call with the same options returns the same storage object, so states with the same key in one tab find each other. And it does not belong to the component that created it: a debounced write still lands after the visitor has navigated away.

## The same format on both sides

Cookie name and value are both `encodeURIComponent`-encoded, by the server and by the browser, so either side reads what the other wrote. The value is the string the state persists: plain JSON, or an envelope when the call has a `ttl` or a `version`:

```json
{ "__vss": 1, "value": "\"dark\"", "expires": 1767225600000, "v": 2 }
```

That envelope is the format of the whole smart-state family, held to the byte by fixture tests every package runs. A React app and a Nuxt app on the same host can share a cookie, TTL and version included.

## Options

```ts
useCookieStorage(options?: CookieStorageOptions): StorageLike
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `maxAge` | none | Seconds until the cookie expires. Wins over `days`. |
| `path` | `'/'` | Cookie path. |
| `domain` | the current host | e.g. `'.example.com'`, to share the cookie with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | The `Secure` attribute; always added with `sameSite: 'none'`. |
| `partitioned` | `false` | The `Partitioned` attribute, for a cookie used in an iframe on another site. Turns `Secure` on. |

Options a call does not give come from [`smartState.cookie`](/docs/module-options#cookie) in `nuxt.config`, then from the defaults above.

The cookie's `days` and the state's `ttl` are two different clocks. `days` tells the browser when to drop the cookie; `ttl` is checked by smart-state on every read, on the server too. For a value that should expire, set `ttl`: it is exact, and every tab sees it go.

### Sharing with subdomains

```ts
const [consent, setConsent] = useSmartState<boolean | null>(null, {
  persist: true,
  storageKey: 'cookie-consent',
  storage: useCookieStorage({ domain: '.example.com' }),
})
```

`www.example.com` and `app.example.com` now read and write one cookie. The server sends `Domain=.example.com` with its `Set-Cookie`.

### Values that cannot be sent

- **Over 4096 bytes** (name and value together), a cookie would be dropped by the browser without a word. Both sides throw instead, so the failure reaches the call's `onError` (or a console warning), and the state keeps the value in memory.
- **A `domain` or `path` with control characters** cannot go into a header: on the server, the write throws a `TypeError`, so an option can never split the `Set-Cookie` header.

## Reading it in a server route

Nitro handlers have no components, so they read the cookie with `readSmartCookie`, from `@smart-state/core`. It decodes the same envelope and runs the same `version`, `migrate`, `schema` and `parse` options; pass the ones the state uses. The engine is already installed with the module: add it to your own `package.json` so a strict package manager lets you import it.

```ts title=server/api/theme.get.ts
import { readSmartCookie } from '@smart-state/core'

export default defineEventHandler((event) => {
  // on Nitro 3: event.req.headers.get('cookie')
  const header = getRequestHeader(event, 'cookie')
  const theme = readSmartCookie<'light' | 'dark'>(header, 'theme') ?? 'light'
  return { theme }
})
```

It returns `undefined` when the cookie is missing, expired or rejected. With an async schema or serializer, use `await readSmartCookieAsync(…)`. If you set the module's `prefix`, call `configureSmartState({ prefix })` in a Nitro plugin: a route handler does not go through the module.

## `cookieStorage()`, for comparison

The plain `cookieStorage()` is auto-imported too. It is `@smart-state/vue`'s own, over `document.cookie`, and on the server it reads nothing and writes nothing. A page that uses it renders the initial value and switches to the cookie's value after hydration. Use it for state only the browser needs; use `useCookieStorage()` whenever the server should render the stored value.

| | `useCookieStorage()` | `cookieStorage()` |
| --- | --- | --- |
| Read on the server | Yes, from the request | No |
| Written on the server | Yes, `Set-Cookie` | No |
| Defaults from `nuxt.config` | Yes | No |
| Same format in the browser | Yes | Yes |
