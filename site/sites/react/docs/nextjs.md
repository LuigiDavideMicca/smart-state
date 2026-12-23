---
title: Next.js
description: "useSmartState in the App Router and Pages Router: Client Components, the /server entry for Server Components, and a theme with no flash."
group: Guides
order: 60
---

`@smart-state/react` works in the Next.js App Router and Pages Router as it is. The hooks are Client Component code, the cookie reader runs in Server Components, and the state never leaks from one request into another. This page is the Next.js view of [Cookies and SSR](/docs/cookies-and-ssr).

## Two entries

The package has two entry points, and the App Router is the reason.

| Import from | Has `'use client'` | Exports | Use it in |
| --- | --- | --- | --- |
| `@smart-state/react` | yes | the hooks, the by-key functions, `cookieStorage`, `readSmartCookie`, the types | Client Components, and any code outside React Server Components |
| `@smart-state/react/server` | no | `readSmartCookie`, `cookieStorage`, the types | Server Components, and anywhere else on the server |

The main entry ships with a `'use client'` directive, because it holds hooks. A Server Component can import a component that uses them, but everything it imports *from* that entry is a client reference: calling `readSmartCookie` from there fails with *"Attempted to call readSmartCookie() from the server but readSmartCookie is on the client"*. The `/server` entry has no directive and no React, so a Server Component can call it.

Typed keys declared on `'@smart-state/react'` type `readSmartCookie` from `/server` too: both entries share one registry.

## Where the hook goes

`useSmartState` and `useSmartSelector` are hooks, so they live in Client Components: a file that starts with `'use client'`, or one imported from such a file. You don't need a provider in `layout.tsx`, and you don't need to wrap anything: two Client Components anywhere in the tree that use the same `storageKey` share one value.

A Server Component can render those Client Components and pass them serializable props, such as the initial value it read from a cookie.

## The no-flash theme

A server-rendered page can't read `localStorage`, so on a full page load the server renders the initial value and the stored one arrives after hydration. For a theme, that is a flash of the wrong colours. Store it in a cookie instead, read the cookie in the root layout, and the first byte is right.

```tsx title=app/theme.tsx
'use client'
import { useEffect } from 'react'
import { cookieStorage, useSmartState } from '@smart-state/react'

export type Theme = 'light' | 'dark'

export function useTheme(initial: Theme = 'light') {
  return useSmartState<Theme>(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
    syncTabs: 'broadcast',
  })
}

export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useTheme(initial)

  // the class on <html> came from the server; keep it in step from here on
  useEffect(() => {
    document.documentElement.className = theme
  }, [theme])

  return (
    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
      {theme === 'dark' ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
```

```tsx title=app/layout.tsx
import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { readSmartCookie } from '@smart-state/react/server'
import { ThemeToggle, type Theme } from './theme'

export default async function RootLayout({ children }: { children: ReactNode }) {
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
```

The server writes the right class and the right label in the HTML, and hydration starts from the same value, so React has nothing to correct. A cookie write fires no `storage` event in other tabs, so `syncTabs: 'broadcast'` is what carries a change to them.

On the server, each component renders the initial value it is given, and in the browser the first component to use a key sets it for all. So every component that uses the key in the server-rendered HTML should get the server's value: pass `theme` to each of them, as a prop or through `useTheme(initial)`.

### Without the cookie

Leave out `storage` and the server reads nothing: the page renders `'light'`, hydrates as `'light'`, and switches to the stored theme right after. That is correct, and fine for anything below the fold or behind a click, such as a collapsed sidebar or a draft. Reach for the cookie only for state that is visible in the first paint.

## Dynamic rendering

Reading `headers()` (or `cookies()`) opts a route into dynamic rendering: it is rendered per request instead of at build time. Read the cookie in the root layout and every route becomes dynamic. If most of your pages are static, read it in the layout or page that needs it, or keep the state in `localStorage` and accept the switch after hydration on those pages.

## Selectors during hydration

`useSmartSelector` renders `selector(undefined)` on the server and while hydrating, the same on both sides, so it can't cause a mismatch, and it updates right after hydration. If a slice must be in the server HTML, read the state with `useSmartState` and a server-provided initial value instead. See [Selectors](/docs/selectors#on-the-server).

## Route handlers and middleware

Anything that has the request can read the cookie. In a route handler:

```ts title=app/api/theme/route.ts
import { readSmartCookie } from '@smart-state/react/server'

export function GET(request: Request) {
  const theme = readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ?? 'light'
  return Response.json({ theme })
}
```

Middleware (`proxy.ts` since Next.js 16) works the same way, with `request.headers.get('cookie')`.

## Pages Router

In the Pages Router nothing is a Server Component, so either entry works. Read the cookie in `getServerSideProps` and pass it down:

```tsx title=pages/index.tsx
import type { GetServerSideProps } from 'next'
import { readSmartCookie } from '@smart-state/react/server'
import { ThemeToggle, type Theme } from '../components/theme'

export const getServerSideProps: GetServerSideProps<{ theme: Theme }> = async ({ req }) => ({
  props: { theme: readSmartCookie<Theme>(req.headers.cookie, 'theme') ?? 'light' },
})

export default function Home({ theme }: { theme: Theme }) {
  return <ThemeToggle initial={theme} />
}
```

## What you never need

- `dynamic(() => import('./Widget'), { ssr: false })` to keep a persisted component off the server.
- A `mounted` flag to dodge hydration warnings.
- `typeof window !== 'undefined'` anywhere in your components.
- A provider in `app/layout.tsx` to share state between Client Components.
