`vue-smart-state` is safe to render on the server. This page covers what happens there, the one choice you have to make about hydration, and the cookie recipe that lets the server render the stored value instead of the initial one.

## What happens on the server

On the server (Nuxt, Vue SSR, a static build) there is no `localStorage`: storage, window listeners and cross-tab channels are skipped, and the state starts from its initial value. Nothing throws, and no `typeof window` checks are needed in your code.

## Hydration

The server cannot see `localStorage`, so it renders the initial value. By default the client reads storage during `setup()`: right for a client-only app, where it means no flash of the initial value. In a server-rendered app, though, it makes the first client render differ from the server's HTML.

Pass `hydrate: 'mounted'` there:

```ts
const [sidebar, setSidebar] = useState(true, {
  persist: true,
  storageKey: 'sidebar',
  hydrate: 'mounted'
})
```

The page hydrates with the initial value, the same as the server's, and switches to the stored one right after mount, without a mismatch.

Set the state from `onMounted`, not from `setup()`, in this mode. The stored value is read at mount and replaces a value set during setup (a console warning says so), so that a stored value is never overwritten before it was read. A value set after setup, in a child's `onMounted` for instance, is newer than storage, and is kept. Outside a component there is no mount to wait for, and the value is read at once.

For values the server must get right from the first byte, store them in a cookie, below.

## State per request

State created inside `setup()` belongs to one component instance, hence to one request. A state created at module level is one object shared by every request the server handles: fine in the browser, a data leak on the server. In server-rendered apps, keep per-user state inside `setup()`, or in a Pinia or Nuxt per-request store.

## Cookie storage

`cookieStorage()` is a storage backend over `document.cookie`. A cookie travels with every request, so the server can read it.

```ts
import { useState, cookieStorage } from 'vue-smart-state'

const [theme, setTheme] = useState('light', {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage({ days: 365, sameSite: 'lax' })
})
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `path` | `'/'` | The cookie's path. |
| `domain` | the current host | Set it to share a value with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | Adds `Secure`; always on with `sameSite: 'none'`. |

Share a value with your subdomains by setting `domain`:

```ts
const [consent, setConsent] = useState(false, {
  persist: true,
  storageKey: 'cookie-consent',
  storage: cookieStorage({ domain: '.example.com' }) // app.example.com and www.example.com alike
})
```

- It is SSR-safe: on the server, `getItem` returns `null` and writes do nothing.
- Calls with the same options return the same storage object, so every instance of a key on `cookieStorage()` stays in sync within the tab.
- Browsers keep about 4 KB for a cookie, and silently drop a larger one. A value over that limit throws instead, so it reaches `onError`; the state keeps it in memory.
- TTL, versions and validation work the same on top of it.
- Cookies fire no `storage` event, so to sync them across tabs use `syncTabs: 'broadcast'`.

## No flash: read the cookie on the server

`readSmartCookie(cookieHeader, key, options?)` reads a value `cookieStorage` wrote, from the request's `Cookie` header. Pass the result as the initial value, and the server renders the persisted value:

```ts
import { useState, cookieStorage, readSmartCookie } from 'vue-smart-state'

// server: cookieHeader is the request's Cookie header (req.headers.cookie);
// client: pass document.cookie, or skip it and let storage hydrate
const theme = readSmartCookie<'light' | 'dark'>(cookieHeader, 'theme') ?? 'light'

const [state, setTheme] = useState(theme, {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage()
})
```

It URI-decodes the cookie, understands the TTL and version envelope, and runs the same `serializer`, `version`/`migrate` and `schema`/`parse` options as `useState`: pass the ones the state uses. It returns `undefined` when the cookie is missing, expired, from a newer version, or invalid, and it never throws.

## The Nuxt recipe

Nuxt has already parsed the request's cookies, so the initial value can come from `useCookie`:

```ts
// composables/useTheme.ts
import { useState as useSmartState, cookieStorage } from 'vue-smart-state'

export const useTheme = () => {
  // the server and the client both start from the cookie Nuxt parsed
  const initial = useCookie<'light' | 'dark'>('theme').value ?? 'light'
  return useSmartState(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage()
  })
}
```

Import it under another name, as above: Nuxt has a `useState` of its own. The family also has a package made for Nuxt, [nuxt-smart-state](https://nuxt-smart-state.luigimicca.com), which stores the same format.
