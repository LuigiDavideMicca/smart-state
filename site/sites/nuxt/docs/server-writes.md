---
title: Writing on the server
description: How setState during SSR becomes a Set-Cookie in the browser's own format, and what the server leaves out.
group: Server rendering
order: 60
---

On the server, a state is not only read: every way of setting it writes through its storage at once. With `useCookieStorage()` that write is a `Set-Cookie` on the response, in the format the browser writes, so the value the server chose is also the one the browser keeps.

```ts title=app/composables/useLocale.ts
export const useLocale = () => {
  const [locale, setLocale] = useSmartState<string | null>(null, {
    persist: true,
    storageKey: 'locale',
    storage: useCookieStorage(),
  })

  // no cookie yet: pick one from the request, and the browser keeps it
  if (import.meta.server && locale.value === null) {
    const header = useRequestHeaders(['accept-language'])['accept-language'] ?? ''
    setLocale(header.toLowerCase().startsWith('it') ? 'it' : 'en') // Set-Cookie: locale=%22it%22; …
  }

  return [locale, setLocale] as const
}
```

The first visit gets a cookie with the server's choice; every later request carries it, so the server renders the right language before the visitor has touched anything.

## Where it can run

Anywhere `useCookieStorage()` finds the request: in `setup`, in a composable called from `setup`, in a Nuxt plugin, in route middleware. A plugin is a good home for a value every page needs, since it runs once per request before any page:

```ts title=app/plugins/locale.ts
export default defineNuxtPlugin(() => {
  useLocale()
})
```

A state first used outside a component, as here, is kept for the life of the app in the browser.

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

`partialize` applies here as in the browser. It did not in 1.0: a server write put the whole value in the cookie. If you used it to keep a sensitive field out, read [moving to 1.1](https://smart-state.luigimicca.com/docs/migrate-1.1#security-partialize-in-nuxt).

## What the server leaves out

- **A write that changes nothing.** If the storage already holds the exact string (the request carried the same cookie), no `Set-Cookie` is sent. With a `ttl` it is sent anyway, because the write renews the expiry.
- **`syncTabs`.** A request has no tabs: no `BroadcastChannel` is opened on the server.
- **`writeDebounce`.** Writes are immediate, so no timer outlives a request, and `nuxi generate` exits when it is done. `flush()` has nothing to do.
- **Reading twice.** Storage is read once per key per request; later calls with the same key reuse what was read, including an `undefined` set on purpose.

## Without a cookie

With `localStorage` or `sessionStorage` there is nothing to write on the server. A value set there still travels in the [payload](/docs/payload-and-hydration#the-payload), and the browser stores it if it has nothing of its own for that key.

## A failed write

A write that throws (a cookie over 4096 bytes, an option that cannot go into a header) is reported to the call's `onError` with the `'write'` context, or as a console warning without one. The state keeps the value, so the page still renders it.
