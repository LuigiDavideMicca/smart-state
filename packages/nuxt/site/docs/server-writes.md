On the server, a state is not just read: every way of setting it writes through its storage at once. With `useCookieStorage()` that write is a `Set-Cookie` on the response, in the format the browser writes, so the value the server chose is also the one the browser keeps.

```ts
const [locale, setLocale] = useSmartState<string | null>(null, {
  persist: true,
  storageKey: 'locale',
  storage: useCookieStorage()
})

// no cookie yet: pick one from the request, and the browser keeps it
if (import.meta.server && locale.value === null) {
  setLocale(fromAcceptLanguage()) // Set-Cookie: locale=%22it%22; …
}
```

## What writes

| On the server | Storage |
| --- | --- |
| `setState(value)`, `setState((current) => next)` | Written. |
| `state.value = value` | Written. |
| `reset()` | The initial value, written. |
| `clear()` | The entry removed: with a cookie, a `Set-Cookie` that expires it. |
| `setState(undefined)` | The entry removed, and `undefined` rendered on the client too. |
| `state.value.compact = true` | **Not written.** The rendered value changes; assign a new value instead. |

The value goes out in the same format as in the browser: plain JSON, or the envelope with the `expires` of a `ttl` and the `v` of a `version`. The browser reads it back as if it had written it.

## What the server leaves out

- **A write that changes nothing.** If the storage already holds the exact string — the request carried the same cookie — no `Set-Cookie` is sent. With a `ttl` it is sent anyway, because the write renews the expiry.
- **`syncTabs`.** A request has no tabs: no `BroadcastChannel` is opened on the server.
- **`writeDebounce`.** Writes are immediate, so no timer outlives a request, and `nuxi generate` exits when it is done.
- **Reading twice.** Storage is read once per key per request; later calls with the same key reuse what was read, including an `undefined` set on purpose.

## A failed write

A write that throws — a cookie over 4096 bytes, an option that cannot go into a header — is reported to the call's `onError` with the `'write'` context, or as a console warning without one. The state keeps the value, so the page still renders it.
