---
title: SolidStart, SSR and cookies
description: Server rendering and hydration without mismatches, and cookies read with getRequestEvent so the server renders the stored value.
group: Guides
order: 60
---

`createSmartState` is safe to call during server rendering, in SolidStart or any Solid SSR setup, with no `isServer` guard in your components. The server renders the initial value, hydration matches it, and the stored value takes over once the page is live. With a cookie as storage, the server can read the stored value too, and render it from the first byte.

## On the server

- **Storage is never touched.** There is no `localStorage` on the server, and the package doesn't try: the accessor returns the initial value.
- **Nothing is shared between requests.** On the server each call is a plain value of its own that starts from its initial value. A set changes that render only; no timer or channel is opened.
- **The by-key functions are no-ops.** `getSmartState` returns `undefined`; `setSmartState`, `resetSmartState` and `clearSmartState` do nothing.

## While hydrating

A page rendered on the server has the initial value in its HTML. While Solid hydrates it, `createSmartState` returns that same initial value, so the client claims the markup the server sent. Once the component is mounted, the accessor switches to the stored value, and everything reading it updates in place.

If the user acts before that (a click during hydration, say), the setter switches to the stored value first, so an updater like `(n) => n + 1` works on what was stored, not on the initial value.

## Client-only renders

Anything rendered on the client without hydrating reads storage at once and shows the stored value in its first frame: a Vite single-page app, a client-side navigation to another route, a component mounted later behind a `<Show>`. There is nothing to wait for and nothing to flash.

## The stored value from the first byte

The gap left is the first paint of a server-rendered page: for a moment it shows the initial value, then the stored one. For most state that is fine. For a theme, a locale or a layout choice, it shows. Close it with a cookie:

1. Persist the value with `cookieStorage()`, so it travels with every request.
2. Read it with `readSmartCookie`: from the request on the server, from `document.cookie` in the browser.
3. Use what it returns as the initial value.

Server and client then start from the same value, and hydration has nothing to correct.

```tsx title=src/components/ThemeToggle.tsx
import { getRequestEvent, isServer } from 'solid-js/web'
import { cookieStorage, createSmartState, readSmartCookie } from '@smart-state/solid'

type Theme = 'light' | 'dark'

export function ThemeToggle() {
  // the request's Cookie header on the server, document.cookie in the browser
  const cookies = isServer ? getRequestEvent()?.request.headers.get('cookie') : document.cookie
  const [theme, setTheme] = createSmartState<Theme>(readSmartCookie<Theme>(cookies, 'theme') ?? 'light', {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })
  return <button onClick={() => setTheme(theme() === 'dark' ? 'light' : 'dark')}>{theme()}</button>
}
```

`getRequestEvent()` is Solid's own way to reach the current request during server rendering; SolidStart provides it. `isServer` is a constant your bundler resolves, so the browser build keeps only the `document.cookie` branch.

### One definition for every component

The first initial value of a key wins in the browser. If one component starts the key from the cookie and another starts it from `'light'`, the first one created sets it for both. Put the key in one function and call it wherever the theme is needed:

```ts title=src/lib/theme.ts
import { getRequestEvent, isServer } from 'solid-js/web'
import { cookieStorage, createSmartState, readSmartCookie } from '@smart-state/solid'

export type Theme = 'light' | 'dark'

const cookies = () => (isServer ? getRequestEvent()?.request.headers.get('cookie') : document.cookie)

export function createTheme() {
  return createSmartState<Theme>(readSmartCookie<Theme>(cookies(), 'theme') ?? 'light', {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })
}
```

A complete SolidStart app built this way is in [the examples](/examples#solidstart-rendered-from-a-cookie).

### Which values belong in a cookie

Cookies go to your server with every request, and a browser keeps at most about 4 KB per cookie. Keep them for small values the server needs to render: a theme, a locale, a sidebar that is open or closed. Leave drafts, carts and caches in `localStorage`, where the server never needs them.

## readSmartCookie

```ts
readSmartCookie<T>(cookieHeader: string | null | undefined, storageKey: string, options?: DecodeOptions<T>): T | undefined
```

- `cookieHeader` is a raw `Cookie` header, or `document.cookie`, which has the same format. `null` and `undefined` are accepted.
- It decodes the value as the state does: the ttl and version envelope, then `serializer`, `migrate`, `schema` or `parse`. Pass the same options you gave the state.
- It returns `undefined` when the cookie is missing, expired or invalid, so `?? initial` covers every case.
- With an async serializer, schema or `migrate`, use `await readSmartCookieAsync(…)`, which takes the same arguments.
- With [typed keys](/docs/typescript#typed-keys), the generic is not needed.

## cookieStorage

```ts
cookieStorage(options?: CookieStorageOptions): StorageLike
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `maxAge` | none | Seconds until the cookie expires. Wins over `days`. |
| `partitioned` | `false` | The `Partitioned` attribute, for a cookie in a cross-site iframe. Turns `Secure` on. |
| `path` | `'/'` | The cookie's path. |
| `domain` | the current host | For example `.example.com`, to share it with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false`, always on with `sameSite: 'none'` | The `Secure` attribute. |

It is safe on the server on its own: without a `document`, reads return `null` and writes do nothing. Calls with the same options return the same object. A value over the 4 KB cookie limit throws on write, so it reaches `onError` instead of being dropped by the browser without a word.

The cookie is written from the browser, with `document.cookie`, so it cannot be `HttpOnly`. Don't keep secrets in it.

## Module-level state on the server

On the server, a module is evaluated once per process, not once per request. A state created at the top level of a module, or in a `createRoot` there, is one value for every request that process serves.

- Reading it on the server is fine: it is the initial value.
- Setting it on the server is not: the next request would see the change.

Two more differences: a state created outside any owner doesn't take part in hydration, so it reads storage at once, and it is not cleaned up. In a SolidStart app, create states inside components, or in a function components call, like `createTheme` above. Keep module-level states for code that only runs in the browser.

## Without SolidStart

Nothing here depends on SolidStart itself. With `renderToString` or `renderToStream` from `solid-js/web` and your own server, the first three sections apply as they are. For the cookie, pass the request's `Cookie` header down to your components however your server prefers (a context, a prop), and read it with `readSmartCookie` in the same way.
