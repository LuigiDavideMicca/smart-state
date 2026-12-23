---
title: Examples
description: "Complete React and Next.js examples: an App Router layout with no flash, a Vite SPA, a form draft, an expiring code, a migrated cart, typed keys."
h1: Copy, paste,
h1em: ship.
---

Complete files, ready to paste into a React or Next.js app. Each one runs as it is with `@smart-state/react` installed; the comments say why each line is there.

## Next.js App Router: preferences with no flash

A theme and a density, kept in a cookie so the root layout can render them in the first byte. The options that decide how the value is read live in one plain module, imported by the Server Component and the Client Component alike, so both sides decode the cookie the same way.

```ts title=app/prefs.ts
// no 'use client': the server and the client both import this module
import type { DecodeOptions } from '@smart-state/react/server'

export type Prefs = { theme: 'light' | 'dark'; density: 'comfortable' | 'compact' }

export const defaultPrefs: Prefs = { theme: 'light', density: 'comfortable' }

const isPrefs = (value: unknown): value is Prefs => {
  const p = value as Partial<Prefs> | null
  return (
    (p?.theme === 'light' || p?.theme === 'dark') &&
    (p?.density === 'comfortable' || p?.density === 'compact')
  )
}

// how a stored value is read, on both sides: anything else falls back to the defaults
export const prefsDecode: DecodeOptions<Prefs> = {
  version: 1,
  parse: (value) => {
    if (!isPrefs(value)) throw new Error('invalid prefs')
    return value
  },
}
```

```tsx title=app/prefs-client.tsx
'use client'
import { useEffect } from 'react'
import { cookieStorage, useSmartState } from '@smart-state/react'
import { defaultPrefs, prefsDecode, type Prefs } from './prefs'

export function usePrefs(initial: Prefs = defaultPrefs) {
  return useSmartState<Prefs>(initial, {
    ...prefsDecode,
    persist: true,
    storageKey: 'prefs',
    storage: cookieStorage({ days: 365 }),
    syncTabs: 'broadcast', // cookies fire no storage event: the channel tells the other tabs
  })
}

export function PrefsBar({ initial }: { initial: Prefs }) {
  const [prefs, setPrefs] = usePrefs(initial)

  // <html> got its attributes from the server; keep them in step after a change
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
    document.documentElement.dataset.density = prefs.density
  }, [prefs])

  return (
    <div role="toolbar" aria-label="Display">
      <button onClick={() => setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))}>
        {prefs.theme === 'dark' ? 'Light' : 'Dark'} theme
      </button>
      <button
        onClick={() =>
          setPrefs((p) => ({ ...p, density: p.density === 'compact' ? 'comfortable' : 'compact' }))
        }
      >
        {prefs.density === 'compact' ? 'Comfortable' : 'Compact'}
      </button>
    </div>
  )
}
```

```tsx title=app/layout.tsx
import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { readSmartCookie } from '@smart-state/react/server' // the entry a Server Component can call
import { defaultPrefs, prefsDecode, type Prefs } from './prefs'
import { PrefsBar } from './prefs-client'

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookie = (await headers()).get('cookie')
  const prefs = readSmartCookie<Prefs>(cookie, 'prefs', prefsDecode) ?? defaultPrefs

  return (
    <html lang="en" data-theme={prefs.theme} data-density={prefs.density}>
      <body>
        <PrefsBar initial={prefs} />
        {children}
      </body>
    </html>
  )
}
```

Reload the page in dark mode and the HTML arrives dark: no flash, and no hydration warning, because the client starts from the same value the server rendered. Reading `headers()` makes the routes under this layout dynamic; the [Next.js](/docs/nextjs#dynamic-rendering) page has the trade-off.

## Vite SPA: settings shared without a provider

In a client-only app every render can read storage, so the stored value is there in the first frame. Two components that never pass a prop share one key, and a second tab follows along.

```ts title=src/useSettings.ts
import { useSmartState } from '@smart-state/react'

export type Settings = {
  sidebar: boolean
  fontSize: number
  language: 'en' | 'it' | 'de'
}

const defaults: Settings = { sidebar: true, fontSize: 16, language: 'en' }

// one hook per key: every caller passes the same initial value and options
export const useSettings = () =>
  useSmartState(defaults, {
    persist: true,
    storageKey: 'settings',
    syncTabs: true, // localStorage: the storage event is enough
    mergeDefaults: true, // a field added in a later release gets its default
  })
```

```tsx title=src/App.tsx
import { useSettings } from './useSettings'

function Sidebar() {
  const [settings] = useSettings()
  if (!settings.sidebar) return null
  return <nav className="sidebar">…</nav>
}

function SettingsPanel() {
  const [settings, setSettings, { reset }] = useSettings()
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <label>
        <input
          type="checkbox"
          checked={settings.sidebar}
          onChange={(e) => setSettings((s) => ({ ...s, sidebar: e.target.checked }))}
        />
        Show the sidebar
      </label>
      <label>
        Font size
        <input
          type="range"
          min={12}
          max={24}
          value={settings.fontSize}
          onChange={(e) => setSettings((s) => ({ ...s, fontSize: Number(e.target.value) }))}
        />
      </label>
      <select
        value={settings.language}
        onChange={(e) => setSettings((s) => ({ ...s, language: e.target.value as typeof s.language }))}
      >
        <option value="en">English</option>
        <option value="it">Italiano</option>
        <option value="de">Deutsch</option>
      </select>
      <button type="button" onClick={reset}>
        Restore defaults
      </button>
    </form>
  )
}

export function App() {
  const [settings] = useSettings()
  return (
    <div style={{ fontSize: settings.fontSize }} lang={settings.language}>
      <Sidebar />
      <main>
        <SettingsPanel />
      </main>
    </div>
  )
}
```

```tsx title=src/main.tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

// no provider: the state lives by key, outside the tree
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

## A form draft that survives a closed tab

A comment box that keeps what the user typed through a reload, a crash or a closed tab, with one storage write per pause instead of one per keystroke. The key includes the post's id, so each post has its own draft; drafts of posts nobody has open are not kept in memory.

```tsx title=src/CommentForm.tsx
import { useState } from 'react'
import { useSmartState } from '@smart-state/react'

export function CommentForm({ postId, onSend }: { postId: string; onSend: (text: string) => Promise<void> }) {
  const [text, setText, { flush, clear }] = useSmartState('', {
    persist: true,
    storageKey: `draft:${postId}`,
    writeDebounce: 400, // write once the typing pauses
  })
  const [sending, setSending] = useState(false)

  const send = async () => {
    flush() // if the request fails and the tab closes, storage has the last keystroke
    setSending(true)
    try {
      await onSend(text)
      clear() // sent: the draft goes, from storage too
    } finally {
      setSending(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
      <button disabled={sending || text.trim() === ''}>Send</button>
    </form>
  )
}
```

The state updates on every keystroke, like `useState`; only the write waits. A pending write is also flushed when the tab is hidden or closed, and when the form unmounts. More in [Debounce and flush](/docs/debounce-and-flush).

## A one-time code that expires

A verification code that is valid for 15 seconds, in this tab and every other one, with a countdown read from the deadline in storage. When the time runs out the state goes back to `null` on its own: no interval decides that, the hook does.

```tsx title=src/OneTimeCode.tsx
import { useEffect, useState } from 'react'
import { useSmartState } from '@smart-state/react'

type Otp = { code: string } | null

const KEY = 'otp'
const TTL = 15_000

// the deadline smart-state wrote next to the value
const expiresAt = (): number | undefined => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')?.expires
  } catch {
    return undefined
  }
}

export function OneTimeCode() {
  const [otp, setOtp, { clear }] = useSmartState<Otp>(null, {
    persist: true,
    storageKey: KEY,
    ttl: TTL, // gone in 15 s, from every tab and from storage
    syncTabs: 'broadcast',
  })
  const [left, setLeft] = useState(0)

  // only the display ticks; the expiry itself needs no timer of yours
  useEffect(() => {
    if (!otp) return
    const tick = () => setLeft(Math.max(0, Math.ceil(((expiresAt() ?? Date.now()) - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [otp])

  const issue = () => setOtp({ code: String(Math.floor(100000 + Math.random() * 900000)) })

  if (!otp) return <button onClick={issue}>Send me a code</button>

  return (
    <p>
      Your code is <strong>{otp.code}</strong>, valid for {left} s.{' '}
      <button onClick={clear}>Cancel</button>
    </p>
  )
}
```

The `ttl` counts from the last write, so issuing a new code starts a fresh 15 seconds. For a deadline that never moves, write once: a banner dismissed with `ttl: 7 * 24 * 60 * 60 * 1000` comes back a week later. See [TTL and expiry](/docs/ttl).

## A cart that changed shape

Release 1 stored the cart as a list of product ids. Release 2 stores lines with a quantity. Users who added items before the deploy keep them: `migrate` upgrades the old shape once, writes it back, and the schema checks the result. Anything that fails validation (a hand-edited entry, a broken extension) falls back to an empty cart instead of crashing the render.

```tsx title=src/useCart.ts
import { z } from 'zod'
import { useSmartState } from '@smart-state/react'

const Line = z.object({ id: z.string(), qty: z.number().int().positive() })
const Cart = z.array(Line)
export type Cart = z.infer<typeof Cart>

const V1 = z.array(z.string()) // what release 1 stored: ['sku-1', 'sku-1', 'sku-2']

export const useCart = () =>
  useSmartState<Cart>([], {
    persist: true,
    storageKey: 'cart',
    syncTabs: true,
    schema: Cart, // checks every read, every other tab's write and what migrate returns
    version: 2,
    migrate: (old, fromVersion) => {
      // release 1 stored no version: it reads as version 0
      if (fromVersion === 0) {
        const ids = V1.safeParse(old)
        if (!ids.success) return undefined // not a v1 cart either: discard it
        const qty = new Map<string, number>()
        for (const id of ids.data) qty.set(id, (qty.get(id) ?? 0) + 1)
        return [...qty].map(([id, n]) => ({ id, qty: n }))
      }
      return undefined // a version we never shipped: discard it
    },
    onError: (error, context) => console.warn(`cart ${context}:`, error),
  })
```

```tsx title=src/CartButton.tsx
import { useCart } from './useCart'

export function AddToCart({ id }: { id: string }) {
  const [, setCart] = useCart()
  const add = () =>
    setCart((cart) =>
      cart.some((line) => line.id === id)
        ? cart.map((line) => (line.id === id ? { ...line, qty: line.qty + 1 } : line))
        : [...cart, { id, qty: 1 }],
    )
  return <button onClick={add}>Add to cart</button>
}
```

Release 3 can bump `version` to 3 and add a branch for `fromVersion === 2`. If you ever roll a deploy back to a lower `version`, a cart the newer release stored is not touched: the older code starts from an empty cart, and unless the user changes it meanwhile, the stored one is still there when you roll forward. See [Validation and migrations](/docs/validation-and-migrations#a-value-from-the-future).

## Typed keys across the app

Declare each key once, and every by-key call in the app is typed, with no generics: the logout in your API client, a selector in the header, the cookie read in a Server Component.

```ts title=src/smart-state.d.ts
import type { Cart } from './useCart'

declare module '@smart-state/react' {
  interface SmartStateRegistry {
    cart: Cart
    token: string
    theme: 'light' | 'dark'
  }
}
```

```ts title=src/api.ts
import { clearSmartState, getSmartState } from '@smart-state/react'

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getSmartState('token') // string | undefined
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(path, { ...init, headers })
  if (res.status === 401) {
    clearSmartState('token') // every component using 'token' re-renders as logged out
    clearSmartState('cart')
    throw new Error('signed out')
  }
  return res.json() as Promise<T>
}
```

```tsx title=src/CartCount.tsx
import { useSmartSelector } from '@smart-state/react'

export function CartCount() {
  // cart is Cart | undefined: typed by the registry, re-renders only when the count changes
  const count = useSmartSelector('cart', (cart) => cart?.reduce((n, line) => n + line.qty, 0) ?? 0)
  return <span aria-label={`${count} items in the cart`}>{count}</span>
}
```

The `.d.ts` file needs one top-level `import` or `export` to be a module, or `declare module` replaces the package's types instead of adding to them. More in [TypeScript and typed keys](/docs/typescript#typed-keys).
