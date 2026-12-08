`useCookieStorage()` is a storage adapter over cookies that the server can read. Pass it as the `storage` of a call and the stored value is rendered on the server, from the request's cookies, instead of arriving after the page mounts.

```vue
<script setup lang="ts">
const [locale, setLocale] = useSmartState('en', {
  persist: true,
  storageKey: 'locale',
  storage: useCookieStorage()
})
</script>
```

It is auto-imported, and it is a `StorageLike`: `getItem`, `setItem` and `removeItem`, like `localStorage`.

## On the server

- **It reads the request's cookies.** The `Cookie` header is parsed once per request, not once per read.
- **It answers every write with `Set-Cookie`** on the response: a `setState`, an assignment, `reset()` or `clear()` during SSR. See [Writing on the server](/docs/server-writes).
- **It writes a cookie once per response.** A later write for the same name, domain and path replaces the earlier `Set-Cookie`, and leaves every other `Set-Cookie` of the response alone.
- **It reads what it wrote.** After a write in the same request, a read gives the new value, not the one the request came with.
- **It needs the request**, so call it where the Nuxt context is available: in `setup`, in a plugin, in route middleware.
- **It works on Nitro 2 and Nitro 3**: h3 v1's Node request and response, and h3 v2's web `Request` and response `Headers`.

The cookie is written like this, with the attributes in this order:

```text
theme=%22dark%22; Max-Age=31536000; Path=/; Expires=Wed, 08 Dec 2027 09:00:00 GMT; SameSite=Lax
```

It is never `HttpOnly`: the browser half reads the same cookie through `document.cookie`, so keep secrets out of it.

## In the browser

Here it is vue-smart-state's `cookieStorage()`, over `document.cookie`. Every `useCookieStorage()` call with the same options returns the same storage object, so states with the same key in one tab find each other. And it does not belong to the component that created it: a debounced write still lands after the visitor has navigated away.

## The same format on both sides

Cookie name and value are both `encodeURIComponent`-encoded, by the server and by the browser, so either side reads what the other wrote. The value is the string the state persists: plain JSON, or the envelope when the call has a `ttl` or a `version`:

```text
{"__vss":1,"value":"\"dark\"","expires":1767225600000,"v":2}
```

That envelope is the format of the whole family — `smart-state` for React, `vue-smart-state` and this module — and byte-level fixture tests hold all three to it. A React app and a Nuxt app on the same host can share a cookie, TTL and version included.

## Options

```ts
useCookieStorage(options?: CookieStorageOptions): StorageLike
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `path` | `'/'` | Cookie path. |
| `domain` | the current host | e.g. `'.example.com'`, to share the cookie with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | The `Secure` attribute; always added with `sameSite: 'none'`. |

Options a call does not give come from [`smartState.cookie`](/docs/module-options#cookie) in `nuxt.config`, then from the defaults above.

### Sharing with subdomains

```ts
const [consent, setConsent] = useSmartState<boolean | null>(null, {
  persist: true,
  storageKey: 'cookie-consent',
  storage: useCookieStorage({ domain: '.example.com' })
})
```

`www.example.com` and `app.example.com` now read and write one cookie. The server sends `Domain=.example.com` with its `Set-Cookie`, and a later write on the server for the same name, domain and path replaces it.

### Values that cannot be sent

- **Over 4096 bytes** (name and value together), a cookie would be silently dropped by the browser. Both sides throw instead, so the failure reaches the call's `onError` (or a console warning), and the state keeps the value in memory.
- **A `domain` or `path` with control characters** cannot go into a header: on the server, the write throws a `TypeError`, so an option can never split the `Set-Cookie` header.

## `cookieStorage()`, for comparison

The plain `cookieStorage()` is auto-imported too. It is vue-smart-state's own, over `document.cookie`, and on the server it reads nothing and writes nothing. A page that uses it renders the initial value and switches to the cookie's value after hydration. Use it for state only the browser needs; use `useCookieStorage()` whenever the server should render the stored value.

| | `useCookieStorage()` | `cookieStorage()` |
| --- | --- | --- |
| Read on the server | ✅ from the request | ❌ |
| Written on the server | ✅ `Set-Cookie` | ❌ |
| Defaults from `nuxt.config` | ✅ | ❌ |
| Same format in the browser | ✅ | ✅ |
