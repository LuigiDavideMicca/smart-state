`smart-state` is safe for server rendering by design, App Router and Pages Router alike, with no `typeof window` guards in your code. And with its cookie adapter, the server can read the stored value and render it from the first byte: nothing to flash, nothing to mismatch.

## What happens on the server

- **The server never shares state between requests.** Each component renders the initial value it was given in that render; `setState` during a server render only affects that render, and nothing is kept in module-level memory.
- `getSmartState` returns `undefined` and `setSmartState` is a no-op on the server; `useSmartSelector` renders `selector(undefined)`.
- **Hydration renders the initial value**, exactly like the server did, and switches to the stored value right after: no hydration mismatch.
- **Client-only renders read storage synchronously**: a Vite SPA, a client-side navigation, or anything mounted after hydration shows the stored value in its first frame, with no flash.
- The main entry ships with a `'use client'` directive, because it holds the hooks: Server Components can import it as a client boundary, but cannot *call* anything from it. To read a cookie in a Server Component, import `readSmartCookie` from **`smart-state/server`** (new in 0.4.1).

The one gap is the first paint of a server-rendered page: the server cannot read `localStorage`, so it renders the initial value, and the stored one arrives right after hydration. The cookie recipe closes it.

## The no-flash cookie recipe

`cookieStorage()` is a storage backend over `document.cookie`, which means the server receives the value with every request. Read it there with `readSmartCookie` from `smart-state/server` and pass it to the hook as the initial value: server and client render the same thing. Shown here with the Next.js App Router:

```tsx
// theme.tsx
'use client'
import { useSmartState, cookieStorage } from 'smart-state'

export type Theme = 'light' | 'dark'

export const useTheme = (initial: Theme = 'light') =>
  useSmartState<Theme>(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 })
  })

export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useTheme(initial)
  return <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme}</button>
}
```

```tsx
// app/layout.tsx — Server Component
import { headers } from 'next/headers'
import { readSmartCookie } from 'smart-state/server'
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
```

The server renders the right class and the right toggle from the first byte, and hydration starts from the same value. Without the server-provided initial value the page is still correct, but hydration renders `'light'` first and switches to the stored theme right after, so anything that syncs the theme from an effect would flicker.

Only the *first* component to use a key sets its initial value, so pass the server value to the component that renders first, or to all of them.

## `readSmartCookie`

```ts
readSmartCookie<T>(cookieHeader, key, options?): T | undefined
```

- `cookieHeader` is the raw `Cookie` request header: `headers().get('cookie')`, `request.headers.get('cookie')`, `req.headers.cookie`. `null` and `undefined` are accepted.
- It URI-decodes the value, understands the TTL and version envelope, and runs the same `serializer`, `version`, `migrate`, `schema` and `parse` options as the hook. Pass the same ones.
- It returns `undefined` when the cookie is missing, expired or invalid.
- In a Server Component, import it from `smart-state/server`: that entry has no `'use client'` directive and no React, and exports `readSmartCookie`, `cookieStorage` and the types. Called from the main entry, a Server Component fails with *"Attempted to call readSmartCookie() from the server but readSmartCookie is on the client"*. Route handlers, middleware, `getServerSideProps` and any plain Node server can use either entry.

## `cookieStorage`

```ts
cookieStorage(options?): StorageLike
```

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `path` | `'/'` | Cookie path. |
| `domain` | the current host | e.g. `.example.com` to share it with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `true` when `sameSite: 'none'` | The `Secure` attribute. |

It is SSR-safe on its own: without a `document`, reads return `null` and writes do nothing. A malformed cookie value reads as `null`, and a value over the browser's 4 KB cookie limit throws, so it reaches `onError` instead of being dropped silently.

Cookies travel with every request to your server, so keep them for small values the server needs to render — a theme, a locale, a layout choice — and leave the rest in `localStorage`.
