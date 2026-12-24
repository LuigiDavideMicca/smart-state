---
title: Cookies and SSR
description: Server rendering and hydration without mismatches, and the cookie recipe that renders the stored value from the first byte.
group: Guides
order: 50
---

`@smart-state/react` is safe to render on the server by design, in Next.js, React Router, TanStack Start or your own `renderToString`, with no `typeof window` checks in your components. With a cookie as storage, the server can also read the stored value and render it in the first byte: nothing to flash, nothing to mismatch.

## What happens on the server

- **Nothing is shared between requests.** On the server each component renders the initial value it was given in that render. Setting state during a server render affects that render only, and nothing is kept in module-level memory, so one user's value can never leak into another user's HTML.
- **Storage is never touched**: no `localStorage`, no timers, no `BroadcastChannel`.
- **The by-key functions do nothing**: `getSmartState` returns `undefined`; `setSmartState`, `resetSmartState` and `clearSmartState` are no-ops, and `useSmartSelector` renders `selector(undefined)`.

## Hydration

`useSmartState` hands `useSyncExternalStore` the initial value as its server snapshot. So while React hydrates, the component renders the same initial value the server did, and React re-renders it with the stored value right after hydration. No hydration mismatch warning, no `useEffect(() => setMounted(true))` in your code.

**Client-only renders read storage synchronously.** A Vite SPA, a client-side navigation, a component mounted after hydration (a modal, a lazy route): each shows the stored value in its first render, with no flash.

The one gap is the first paint of a server-rendered page. The server cannot read `localStorage`, so it renders the initial value, and the stored one arrives right after hydration. For a theme, that is a visible flash. A cookie closes the gap.

## The no-flash cookie recipe

`cookieStorage()` is a storage backend over `document.cookie`, so the value travels to your server with every request. Read it there with `readSmartCookie`, pass it down as the initial value, and server and client render the same thing:

1. the client component stores the state in a cookie: `storage: cookieStorage()`;
2. the server reads the `Cookie` header: `readSmartCookie(header, 'theme')`;
3. the server passes the result as the initial value of the first component using the key.

```tsx title=theme.tsx
'use client'
import { cookieStorage, useSmartState } from '@smart-state/react'

export type Theme = 'light' | 'dark'

export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useSmartState<Theme>(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })
  return <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme}</button>
}
```

How step 2 looks depends on your framework. In the Next.js App Router it is a Server Component, with `readSmartCookie` imported from `@smart-state/react/server`; the [Next.js](/docs/nextjs#the-no-flash-theme) page has the whole layout. In a React Router or Remix loader, it is the request:

```ts title=app/root.tsx
import { readSmartCookie } from '@smart-state/react/server'
import type { Theme } from './theme'

export async function loader({ request }: { request: Request }) {
  return { theme: readSmartCookie<Theme>(request.headers.get('cookie'), 'theme') ?? 'light' }
}
```

Only the *first* component to use a key sets its initial value, so pass the server value to the component that renders first, or to all of them.

Cookies travel with every request to your origin, so keep them for small values the server needs to render: a theme, a locale, a layout choice, a dismissed banner. Leave the rest in `localStorage`.

## `readSmartCookie`

```ts
readSmartCookie<T>(cookieHeader, storageKey, options?): T | undefined
```

- `cookieHeader` is the raw `Cookie` request header: `(await headers()).get('cookie')`, `request.headers.get('cookie')`, `req.headers.cookie`. `null` and `undefined` are fine.
- It URI-decodes the value, opens the TTL and version envelope, and runs the same `serializer`, `version`, `migrate`, `schema` and `parse` as the hook. Pass the same ones. (`mergeDefaults` is not among them: merge on your side if you need to.)
- It returns `undefined` when the cookie is missing, expired or invalid, so `?? fallback` gives you the initial value.
- With [typed keys](/docs/typescript#typed-keys), `readSmartCookie(header, 'theme')` is typed without a generic.

It is exported by both entries. In a React Server Component, import it from `@smart-state/react/server`; anywhere else (route handlers, middleware, loaders, `getServerSideProps`, a plain Node server) either entry works. Why the two entries: [Next.js](/docs/nextjs#two-entries).

## `cookieStorage`

```ts
cookieStorage(options?): StorageLike
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `maxAge` | none | Seconds until the cookie expires. Wins over `days`. |
| `partitioned` | `false` | The `Partitioned` attribute, for a cookie in a cross-site iframe. Turns `Secure` on. |
| `path` | `'/'` | The cookie's path. |
| `domain` | the current host | `.example.com` shares it with every subdomain. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | The `Secure` attribute; always on with `sameSite: 'none'`. |

It is SSR-safe on its own: without a `document`, reads return `null` and writes do nothing. A malformed cookie value reads as `null`. A value over the browser's 4 KB cookie limit throws, so it reaches `onError` instead of the browser dropping it without a word. The same options return the same storage object, so calling `cookieStorage()` inline in a render is fine.

A `ttl` and a cookie's `days` are separate clocks: `days` is when the browser deletes the cookie, `ttl` is when smart-state stops trusting the value inside it. Use `ttl` for expiry that matters, and leave `days` long.
