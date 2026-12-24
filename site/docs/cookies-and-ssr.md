---
title: Cookies and SSR
description: Server rendering without mismatches, and cookies that let the server render the stored value from the first byte.
group: Features
order: 60
---

Every package is safe for server rendering by design, with no `typeof window` guards in your code. With a cookie as storage, the server can also read the stored value and render it from the first byte: nothing to flash, nothing to mismatch.

## What happens on the server

- **Nothing is shared between requests.** On the server a state is a plain value that starts from the initial value it was given; setting it affects that render only, and nothing is kept in module-level memory. Storage is never touched, and no channel or timer is opened.
- **The by-key functions are no-ops**: `getSmartState` returns `undefined`, `setSmartState` does nothing.
- **Hydration starts from the initial value**, like the server did, wherever a mismatch would matter:
  - React renders the initial value while hydrating and switches to the stored one right after, with no mismatch warning.
  - Solid does the same: the initial value while hydrating, the stored one once mounted.
  - Vue reads storage after mount in a component that hydrates server HTML, and during setup everywhere else; `hydrate` overrides that. Nuxt also knows which storage the server could read.
  - Svelte shows the initial value until the component is mounted.
- **Client-only renders read storage synchronously**: a single-page app, a client-side navigation or anything mounted after hydration shows the stored value in its first frame.

The one gap is the first paint of a server-rendered page: the server cannot read `localStorage`. The cookie recipe closes it.

## The no-flash cookie recipe

`cookieStorage()` is a storage backend over `document.cookie`, so the value travels with every request. Read it on the server with `readSmartCookie`, and start the state from it: server and client render the same thing.

```tsx fw=react title=app/layout.tsx
// a Server Component: readSmartCookie comes from the entry with no 'use client'
import { headers } from 'next/headers'
import { readSmartCookie } from '@smart-state/react/server'
import { ThemeToggle, type Theme } from './theme'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = readSmartCookie<Theme>((await headers()).get('cookie'), 'theme') ?? 'light'
  return (
    <html lang="en" className={theme}>
      <body>
        <ThemeToggle initial={theme} />
        {children}
      </body>
    </html>
  )
}

// theme.tsx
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

```ts fw=vue title=useTheme.ts
import { cookieStorage, readSmartCookie, useState } from '@smart-state/vue'

export type Theme = 'light' | 'dark'

// on the server, pass the request's Cookie header in (from your SSR entry,
// through provide/inject); in the browser, document.cookie is the same thing
export function useTheme(cookieHeader?: string) {
  const header = cookieHeader ?? (typeof document === 'undefined' ? '' : document.cookie)
  const initial = readSmartCookie<Theme>(header, 'theme') ?? 'light'
  return useState<Theme>(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })
}
```

```vue fw=nuxt title=app/components/ThemeToggle.vue
<script setup lang="ts">
// useCookieStorage reads the request's cookies on the server and answers
// writes with Set-Cookie: the server renders the stored theme by itself
const [theme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage({ days: 365 }),
})
</script>

<template>
  <button @click="theme = theme === 'dark' ? 'light' : 'dark'">{{ theme }}</button>
</template>
```

```tsx fw=solid title=ThemeToggle.tsx
import { getRequestEvent, isServer } from 'solid-js/web'
import { cookieStorage, createSmartState, readSmartCookie } from '@smart-state/solid'

type Theme = 'light' | 'dark'

export function ThemeToggle() {
  // SolidStart: the request's cookies on the server, document.cookie in the browser
  const header = isServer ? getRequestEvent()?.request.headers.get('cookie') : document.cookie
  const [theme, setTheme] = createSmartState<Theme>(readSmartCookie<Theme>(header, 'theme') ?? 'light', {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })
  return <button onClick={() => setTheme(theme() === 'dark' ? 'light' : 'dark')}>{theme()}</button>
}
```

```ts fw=svelte title=src/routes/+layout.server.ts
// SvelteKit: read the cookie in a server load…
import { readSmartCookie } from '@smart-state/svelte'

export const load = ({ request }) => ({
  theme: readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ?? 'light',
})

// …and start the state from it, in +layout.svelte:
//
//   let { data, children } = $props()
//   const theme = smartState(data.theme, {
//     persist: true,
//     storageKey: 'theme',
//     storage: cookieStorage({ days: 365 }),
//   })
```

```ts fw=vanilla title=server.ts
import { readSmartCookie } from '@smart-state/core'

// any server: Node, Bun, Deno, a worker
Bun.serve({
  fetch(request) {
    const theme = readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ?? 'light'
    return new Response(`<html class="${theme}">…`, { headers: { 'content-type': 'text/html' } })
  },
})
```

Cookies travel with every request to your server, so keep them for small values the server needs to render (a theme, a locale, a layout choice) and leave the rest in `localStorage`.

## `readSmartCookie`

```ts
readSmartCookie<T>(cookieHeader, key, options?): T | undefined
```

- `cookieHeader` is the raw `Cookie` request header: `request.headers.get('cookie')`, `req.headers.cookie`, `document.cookie`. `null` and `undefined` are accepted.
- It URI-decodes the value, understands the ttl and version envelope, and runs the same `serializer`, `version`, `migrate`, `schema` and `parse` options as the states do. Pass the same ones.
- It returns `undefined` when the cookie is missing, expired or invalid.
- With an async serializer, schema or `migrate`, use `await readSmartCookieAsync(…)`, which takes the same arguments. `readSmartCookie` returns `undefined` there and warns.
- With a [key prefix](/docs/app-settings), call `configureSmartState` on the server too.
- Every package exports it. In a React Server Component, import it from **`@smart-state/react/server`**: that entry has no `'use client'` and no React. Called from the main entry, a Server Component fails with *"Attempted to call readSmartCookie() from the server but readSmartCookie is on the client"*. `@smart-state/core` has no `'use client'` either, and works anywhere.

## `cookieStorage`

```ts
cookieStorage(options?): StorageLike
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `maxAge` | | Seconds until the cookie expires. Wins over `days`. |
| `path` | `'/'` | Cookie path. |
| `domain` | the current host | e.g. `.example.com` to share it with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false`, and always on with `sameSite: 'none'` | The `Secure` attribute. |
| `partitioned` | `false` | The `Partitioned` attribute (CHIPS), for a cookie used in an iframe on another site. Turns `Secure` on. |

It is SSR-safe on its own: without a `document`, reads return `null` and writes do nothing. Calls with the same options return the same object, so writing it inline is fine. Every `cookieStorage()` state on one key is one state, whatever its options: give one key one set of options. A malformed cookie value reads as `null`, and a value over the browser's 4 KB cookie limit throws, so it reaches `onError` instead of being dropped silently.
