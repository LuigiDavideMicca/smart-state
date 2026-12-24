---
title: Getting started
description: Install @smart-state/react, write a first useSmartState, make it persist and share it between components without a provider.
group: Start
order: 10
---

`@smart-state/react` is one hook, `useSmartState`, that starts out as `useState` and adds what real apps end up writing around it: persistence, state shared by key, cross-tab sync, expiry, migrations, validation, debounced writes and a cookie the server can read. No provider, no store to create, no third-party dependencies. For a value that only needs to persist, there is a [lite entry](https://smart-state.luigimicca.com/docs/lite) on an engine about a third smaller.

## Install

```bash
npm install @smart-state/react
# or: pnpm add / yarn add / bun add
```

React 18 or later is the only peer dependency. The package brings its engine, `@smart-state/core`, with it. ESM and CommonJS builds and the types are included.

Coming from `smart-state` 0.4? It is this package under its old name: see [Migrating](/migrate). Two import lines change, and nothing in your users' storage does.

## Your first state

```tsx title=Counter.tsx
import { useSmartState } from '@smart-state/react'

export function Counter() {
  const [count, setCount] = useSmartState(0)
  return <button onClick={() => setCount((c) => c + 1)}>{count}</button>
}
```

Without options it is `useState`: the same initial value, the same updater functions, the same lazy initializer (`useSmartState(() => expensive())`). The state belongs to this component and nothing else.

## What it returns

A tuple of three:

```tsx
const [value, setValue, { reset, clear, flush }] = useSmartState(initial, options)
```

| | What it does |
| --- | --- |
| `value` | The current value. |
| `setValue(next)` | A value, or an updater `(current) => next`, as with `useState`. |
| `reset()` | Back to the initial value, and to storage too when the state persists. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/debounce-and-flush) value to storage now; does nothing when there is none. |

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload:

```tsx title=Theme.tsx
import { useSmartState } from '@smart-state/react'

type Theme = 'light' | 'dark'

export function ThemeToggle() {
  const [theme, setTheme] = useSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })
  return <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme}</button>
}
```

That one call reads the stored value on load, writes it on every change, and keeps every open tab in step. `persist: true` *requires* a `storageKey`, and the persistence options (`ttl`, `syncTabs`, `version`, `writeDebounce`…) only exist next to `persist`: get it wrong and TypeScript tells you, not your users. See [TypeScript](/docs/typescript#impossible-states-dont-compile).

## Share it between components

The `storageKey` is also the key the state is shared under. Every component that calls `useSmartState` with `storageKey: 'theme'` reads one value, and a write in any of them re-renders the others. No Context, no provider at the root, no prop drilling:

```tsx title=Header.tsx
import { useSmartState } from '@smart-state/react'

export function Header() {
  const [theme] = useSmartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme' })
  return <header data-theme={theme}>…</header>
}
```

The hook is built on `useSyncExternalStore`: renders are consistent under concurrent rendering, and only the components that use a key re-render when it changes. More in [Persistence and storage](/docs/persistence#shared-by-key).

## On the server

Server rendering needs nothing from you: no `typeof window`, no `useEffect` dance. The server renders the initial value, hydration renders it too, and the stored value takes over right after, with no hydration mismatch. A Vite SPA, or anything mounted after hydration, reads storage in its first render. To render the stored value on the server as well, keep it in a cookie: [Cookies and SSR](/docs/cookies-and-ssr), and the [Next.js](/docs/nextjs) page for the App Router.

## Where to go next

- [Persistence and storage](/docs/persistence): keys, `localStorage` and `sessionStorage`, custom backends, serializers, errors.
- [TTL and expiry](/docs/ttl): values that let go on their own.
- [Validation and migrations](/docs/validation-and-migrations): storage is untrusted input.
- [Next.js](/docs/nextjs): Server Components, the `/server` entry, the no-flash recipe.
- [Examples](/examples): complete files to copy, from a Vite SPA to an App Router layout.
- [API reference](/docs/api): every export and every option.
