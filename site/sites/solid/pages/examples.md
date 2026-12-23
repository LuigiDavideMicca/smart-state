---
title: Examples
description: "Complete Solid examples to copy: a Vite app, SolidStart rendered from a cookie, a form draft, a ttl, a migration, a store in createRoot, typed keys."
h1: Solid,
h1em: by example.
---

Complete files, ready to paste into a project. Each example names its files; the imports at the top are all it needs besides `solid-js` and `@smart-state/solid`.

## A Vite app

A theme and a counter that survive a reload, shared by two components, and kept in step across tabs. Start from Vite's Solid template:

```bash
npm create vite@latest my-app -- --template solid-ts
cd my-app
npm install @smart-state/solid
```

```tsx title=src/App.tsx
import { createSmartState } from '@smart-state/solid'

type Theme = 'light' | 'dark'

// one definition of the key, used by every component that needs it
const createTheme = () =>
  createSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })

function ThemeToggle() {
  const [theme, setTheme] = createTheme()
  return (
    <button onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>
      Switch to {theme() === 'light' ? 'dark' : 'light'}
    </button>
  )
}

function Counter() {
  const [count, setCount, { reset }] = createSmartState(0, {
    persist: true,
    storageKey: 'count',
    syncTabs: 'broadcast',
  })
  return (
    <p>
      <button onClick={() => setCount((n) => n + 1)}>Clicked {count()} times</button>
      <button onClick={reset}>Reset</button>
    </p>
  )
}

export default function App() {
  const [theme] = createTheme()
  return (
    <main class={theme()}>
      <ThemeToggle />
      <Counter />
    </main>
  )
}
```

```tsx title=src/index.tsx
/* @refresh reload */
import { render } from 'solid-js/web'
import App from './App'

render(() => <App />, document.getElementById('root')!)
```

Reload: the theme and the count are still there. Open a second tab and press the buttons: both tabs follow. A single-page app renders on the client only, so the stored values are there from the first frame.

## SolidStart, rendered from a cookie

The theme lives in a cookie. The server reads it from the request and renders the stored theme into the first byte of HTML; the browser reads the same cookie, so hydration starts from the same value. No flash, no mismatch. Start from a SolidStart app (`npm init solid@latest`), then add three files.

```ts title=src/lib/theme.ts
import { getRequestEvent, isServer } from 'solid-js/web'
import { cookieStorage, createSmartState, readSmartCookie } from '@smart-state/solid'

export type Theme = 'light' | 'dark'

// the request's Cookie header on the server, document.cookie in the browser
const cookies = () => (isServer ? getRequestEvent()?.request.headers.get('cookie') : document.cookie)

// every component calls this, so the key always starts from the cookie
export function createTheme() {
  return createSmartState<Theme>(readSmartCookie<Theme>(cookies(), 'theme') ?? 'light', {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
    syncTabs: 'broadcast',
  })
}
```

```tsx title=src/app.tsx
import { Router } from '@solidjs/router'
import { FileRoutes } from '@solidjs/start/router'
import { Suspense } from 'solid-js'
import { createTheme } from './lib/theme'
import './app.css'

export default function App() {
  return (
    <Router
      root={(props) => {
        const [theme] = createTheme()
        return (
          <div class={`app ${theme()}`}>
            <Suspense>{props.children}</Suspense>
          </div>
        )
      }}
    >
      <FileRoutes />
    </Router>
  )
}
```

```tsx title=src/routes/index.tsx
import { createTheme } from '~/lib/theme'

export default function Home() {
  const [theme, setTheme] = createTheme()
  return (
    <main>
      <h1>Hello, {theme()} mode</h1>
      <button onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>Switch</button>
    </main>
  )
}
```

Switch to dark, then reload with the network tab open: the HTML the server sends already says `dark`. `syncTabs: 'broadcast'` carries the change to other tabs, which a cookie alone would not do. How each part works: [SolidStart, SSR and cookies](/docs/solidstart).

## A form draft

A contact form that keeps what the user typed through a reload, a closed tab or a failed request. The signal updates on every keystroke; storage is written once the typing pauses. The draft is cleared only once the message has been sent.

```tsx title=src/ContactForm.tsx
import { createSignal, Show } from 'solid-js'
import { createSmartState } from '@smart-state/solid'

type Draft = { email: string; message: string }

export function ContactForm() {
  const [draft, setDraft, { flush, clear }] = createSmartState<Draft>(
    { email: '', message: '' },
    {
      persist: true,
      storageKey: 'contact:draft',
      writeDebounce: 400, // one write when the typing pauses
      mergeDefaults: true, // a field added later starts empty, the rest is kept
    },
  )
  const [status, setStatus] = createSignal<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    flush() // storage holds the last keystroke before anything can go wrong
    setStatus('sending')
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(draft()),
    }).catch(() => null)
    if (response?.ok) {
      clear()
      setStatus('sent')
    } else {
      setStatus('failed')
    }
  }

  return (
    <form onSubmit={submit}>
      <label>
        Email
        <input
          type="email"
          required
          value={draft().email}
          onInput={(e) => setDraft((d) => ({ ...d, email: e.currentTarget.value }))}
        />
      </label>
      <label>
        Message
        <textarea
          required
          value={draft().message}
          onInput={(e) => setDraft((d) => ({ ...d, message: e.currentTarget.value }))}
        />
      </label>
      <button type="submit" disabled={status() === 'sending'}>
        Send
      </button>
      <Show when={status() === 'sent'}>
        <p>Sent. Thank you.</p>
      </Show>
      <Show when={status() === 'failed'}>
        <p>Not sent. Your message is kept: try again.</p>
      </Show>
    </form>
  )
}
```

If the user closes the tab mid-sentence, the pending write is flushed on `pagehide`; if the form unmounts, it is flushed as the component's owner is disposed. More in [Debounce and flush](/docs/debounce-and-flush).

## A banner that comes back

A dismissible announcement that stays dismissed for a week, then shows again. The `ttl` does the counting: after seven days the stored `true` expires and the state goes back to `false`, even in a tab left open.

```tsx title=src/Announcement.tsx
import { Show } from 'solid-js'
import { createSmartState } from '@smart-state/solid'

const WEEK = 7 * 24 * 60 * 60 * 1000

export function Announcement() {
  const [dismissed, setDismissed] = createSmartState(false, {
    persist: true,
    storageKey: 'banner:dismissed',
    ttl: WEEK,
    syncTabs: true, // dismissed in one tab, gone in all of them
  })

  return (
    <Show when={!dismissed()}>
      <aside class="banner">
        <p>Version 3 is out: faster search and saved filters.</p>
        <button onClick={() => setDismissed(true)} aria-label="Dismiss">
          ×
        </button>
      </aside>
    </Show>
  )
}
```

The ttl counts from the last write, so a second click a few days later would start the week again; here there is only one. On a server-rendered page, users who dismissed the banner still get it in the HTML, and it disappears once mounted. If that matters, keep the flag in a cookie as in the [SolidStart example](#solidstart-rendered-from-a-cookie). More in [TTL and expiry](/docs/ttl).

## A versioned shape with a schema

Settings whose shape changed in a release. Version 1 stored `{ theme, compact: boolean }`; version 2 stores `{ theme, density }`. Users who still have the old shape get it upgraded once, and anything that doesn't pass the schema falls back to the defaults.

```tsx title=src/Settings.tsx
import { z } from 'zod'
import { createSmartState } from '@smart-state/solid'

const Settings = z.object({
  theme: z.enum(['light', 'dark']),
  density: z.enum(['compact', 'normal']),
})
type Settings = z.infer<typeof Settings>

const defaults: Settings = { theme: 'light', density: 'normal' }

export function SettingsPanel() {
  const [settings, setSettings, { reset }] = createSmartState(defaults, {
    persist: true,
    storageKey: 'settings',
    schema: Settings,
    version: 2,
    migrate: (old, fromVersion) => {
      if (fromVersion === 1) {
        const v1 = old as { theme: Settings['theme']; compact: boolean }
        return { theme: v1.theme, density: v1.compact ? 'compact' : 'normal' }
      }
      return undefined // older or unknown: start from the defaults
    },
    onError: (error, context) => console.error(`settings ${context} failed`, error),
  })

  return (
    <fieldset>
      <legend>Settings</legend>
      <label>
        Theme
        <select
          value={settings().theme}
          onChange={(e) => setSettings((s) => ({ ...s, theme: e.currentTarget.value as Settings['theme'] }))}
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={settings().density === 'compact'}
          onChange={(e) => setSettings((s) => ({ ...s, density: e.currentTarget.checked ? 'compact' : 'normal' }))}
        />
        Compact
      </label>
      <button onClick={reset}>Restore defaults</button>
    </fieldset>
  )
}
```

The stored entry is now an envelope with `"v":2`. If a rollback ever puts version 1 of the app back in front of it, that release leaves the entry alone, uses its defaults and reports the newer version to `onError`. More in [Validation and migrations](/docs/validation-and-migrations).

## A store in createRoot

A cart that lives outside any component. It is created once in a `createRoot`, so its memo has an owner, and every component that imports it reads the same signal. The `localStorage` key keeps it across reloads, and `'broadcast'` keeps two open tabs on one cart.

```ts title=src/stores/cart.ts
import { createMemo, createRoot } from 'solid-js'
import { createSmartState } from '@smart-state/solid'

export type Line = { id: string; name: string; qty: number }

export const cart = createRoot(() => {
  const [lines, setLines, { clear }] = createSmartState<Line[]>([], {
    persist: true,
    storageKey: 'cart',
    syncTabs: 'broadcast',
  })

  const count = createMemo(() => lines().reduce((n, line) => n + line.qty, 0))

  const add = (item: Omit<Line, 'qty'>) =>
    setLines((all) =>
      all.some((line) => line.id === item.id)
        ? all.map((line) => (line.id === item.id ? { ...line, qty: line.qty + 1 } : line))
        : [...all, { ...item, qty: 1 }],
    )

  const remove = (id: string) => setLines((all) => all.filter((line) => line.id !== id))

  return { lines, count, add, remove, clear }
})
```

```tsx title=src/CartBadge.tsx
import { cart } from './stores/cart'

export function CartBadge() {
  return <span class="badge">{cart.count()}</span>
}
```

```tsx title=src/AddToCart.tsx
import { cart } from './stores/cart'

export function AddToCart(props: { id: string; name: string }) {
  return <button onClick={() => cart.add({ id: props.id, name: props.name })}>Add to cart</button>
}
```

This suits a single-page app. In a server-rendered app, a module like this is one value per server process: read [Module-level state on the server](/docs/solidstart#module-level-state-on-the-server) first.

## Typed keys

Declare the keys of your app once. The by-key functions and `readSmartCookie` then know each key's type, with no generics and no casts.

```ts title=src/smart-state.d.ts
import '@smart-state/solid'

declare module '@smart-state/solid' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    session: { user: string; token: string } | null
  }
}
```

```ts title=src/auth.ts
import { clearSmartState, getSmartState, setSmartState } from '@smart-state/solid'

export function authHeader(): Record<string, string> {
  const session = getSmartState('session') // { user: string; token: string } | null | undefined
  return session ? { authorization: `Bearer ${session.token}` } : {}
}

export function signOut() {
  clearSmartState('session') // every component reading 'session' goes back to null
}

export function toggleTheme() {
  setSmartState('theme', (theme) => (theme === 'light' ? 'dark' : 'light')) // theme: 'light' | 'dark'
}
```

```tsx title=src/Session.tsx
import { Show } from 'solid-js'
import { createSmartState } from '@smart-state/solid'
import { signOut } from './auth'

export function Session() {
  const [session] = createSmartState<{ user: string; token: string } | null>(null, {
    persist: true,
    storageKey: 'session',
    storageType: 'session', // gone when the tab closes
  })
  return (
    <Show when={session()} fallback={<a href="/login">Sign in</a>}>
      {(current) => <button onClick={signOut}>Sign out {current().user}</button>}
    </Show>
  )
}
```

The by-key functions act on keys a state has already used, so `Session` (or any `createSmartState` on `'session'`) must be on the page before `getSmartState('session')` returns a value. More in [TypeScript and typed keys](/docs/typescript#typed-keys).
