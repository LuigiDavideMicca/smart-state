---
title: Cookies, SSR and Nuxt
description: "Server rendering without a mismatch, hydrate: 'mounted', cookie storage, and readSmartCookie for the stored value from the first byte."
group: Guides
order: 80
---

`@smart-state/vue` renders on the server without a guard in your code. This page covers what happens there, how the page hydrates, and the cookie recipe that lets the server render the stored value instead of the initial one. In Nuxt, the module does all of it for you: see [the Nuxt recipe](#the-nuxt-recipe).

## What happens on the server

On the server (Vue SSR, Nuxt, a static build) there is no `localStorage`. Storage, window listeners and cross-tab channels are skipped, and the state starts from its initial value. Nothing throws, and no `typeof window` check is needed in your components.

## Hydration

The server cannot see `localStorage`, so it renders the initial value. A component that hydrates that HTML starts from the initial value too, and switches to the stored one right after mount, so there is no mismatch. Anywhere else, storage is read during `setup()`: a client-only app shows the stored value in its first frame.

That is `hydrate: 'auto'`, the default. `'immediate'` always reads during setup, and `'mounted'` always after mount:

```ts
const [sidebar, setSidebar] = useState(true, {
  persist: true,
  storageKey: 'sidebar',
  hydrate: 'mounted'
})
```

With `'mounted'`, a component created later in the browser waits for its mount as well.

In this mode, set the state from `onMounted`, not from `setup()`. The stored value is read at mount and replaces a value set during setup (a console warning says so), so a stored value is never overwritten before it has been read. A value set after setup, in a child's `onMounted` for instance, is newer than storage and is kept. Outside a component there is no mount to wait for, and the value is read at once.

For values the server must get right from the first byte, use a cookie, below.

## State per request

State created inside `setup()` belongs to one component instance, so to one request. A state created at module level is one object shared by every request the server handles: fine in the browser, a leak of one user's data into another's page on the server. In server-rendered apps, keep per-user state inside `setup()`, in a per-request Pinia store, or in Nuxt.

## Cookie storage

`cookieStorage()` is a storage backend over `document.cookie`. A cookie travels with every request, so the server can read it.

```ts
import { useState, cookieStorage } from '@smart-state/vue'

const [theme, setTheme] = useState('light', {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage({ days: 365, sameSite: 'lax' })
})
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `maxAge` | none | Seconds until the cookie expires. Wins over `days`. |
| `path` | `'/'` | The cookie's path. |
| `domain` | the current host | Set it to share a value with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | Adds `Secure`; always on with `sameSite: 'none'`. |
| `partitioned` | `false` | The `Partitioned` attribute, for a cookie in a cross-site iframe. Turns `Secure` on. |

Share a value with your subdomains by setting `domain`:

```ts
const [consent, setConsent] = useState(false, {
  persist: true,
  storageKey: 'cookie-consent',
  storage: cookieStorage({ domain: '.example.com' }) // app.example.com and www.example.com alike
})
```

- On the server, `getItem` returns `null` and writes do nothing.
- Calls with the same options return the same storage object, so every instance of a key on `cookieStorage()` stays in sync within the tab.
- Browsers keep about 4 KB per cookie and silently drop a larger one. A value over that limit throws instead, so it reaches `onError`; the state keeps it in memory.
- TTL, versions and validation work the same on top of it.
- Cookies fire no `storage` event: to sync them across tabs, use `syncTabs: 'broadcast'`.

## No flash: read the cookie on the server

`readSmartCookie(cookieHeader, key, options?)` reads a value `cookieStorage` wrote, from a `Cookie` header. Pass the result as the initial value, and the server renders the persisted value:

```ts
import { useState, cookieStorage, readSmartCookie } from '@smart-state/vue'

// on the server, cookieHeader is the request's Cookie header;
// in the browser, document.cookie holds the same pairs
const initial = readSmartCookie<'light' | 'dark'>(cookieHeader, 'theme') ?? 'light'

const [theme, setTheme] = useState(initial, {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage()
})
```

It URI-decodes the cookie, understands the TTL and version envelope, and runs the same `serializer`, `version` and `migrate`, `schema` and `parse` as `useState`: pass it the ones the state uses. It returns `undefined` when the cookie is missing, expired, from a newer version or invalid, and it never throws.

How the header reaches a component is up to your server entry. A common way is to `provide` it on the app the server creates for each request, and `provide` `document.cookie` on the client: the [SSR example](/examples#plain-vue-ssr) shows the whole thing.

## The Nuxt recipe

In Nuxt, install [`@smart-state/nuxt`](https://nuxt-smart-state.luigimicca.com). It auto-imports `useSmartState`, and its `useCookieStorage()` reads the request's cookies on the server, answers writes with `Set-Cookie`, and hands the rendered value to the client in the payload:

```vue title=app/components/ThemeToggle.vue
<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage()
})
</script>
```

It stores the same format as this package, so values written by `@smart-state/vue` read the same. Without the module, `@smart-state/vue` works in Nuxt too: import it under another name, since Nuxt has a `useState` of its own, and start from the cookie Nuxt already parsed:

```ts title=composables/useTheme.ts
import { useState as useStoredState, cookieStorage } from '@smart-state/vue'

export const useTheme = () => {
  const initial = useCookie<'light' | 'dark'>('theme').value ?? 'light'
  return useStoredState(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage()
  })
}
```

This works for a value without a `ttl` or a `version`, which `cookieStorage` stores as plain JSON, the form `useCookie` reads. With either, the cookie holds an envelope: use the module, or `readSmartCookie` on the request header.
