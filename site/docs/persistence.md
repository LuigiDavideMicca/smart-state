---
title: Persistence and storage
description: Storage keys, localStorage and sessionStorage, custom backends, serializers and state shared by key.
group: Start
order: 20
---

Persistence is opt-in, per state: `persist: true` and a `storageKey`. The key names the entry in storage, and it is also the key the state is shared under. Every option on this page has the same name and the same meaning in every package.

```ts
{
  persist: true,
  storageKey: 'prefs',
  storageType: 'local', // or 'session'
}
```

## Which storage

| Option | Where the value goes |
| --- | --- |
| `storageType: 'local'` (default) | `localStorage`: survives a reload and a restart of the browser. |
| `storageType: 'session'` | `sessionStorage`: survives a reload, lives as long as the tab. |
| `storage: myBackend` | Anything with `getItem`, `setItem` and `removeItem`, sync or async. Wins over `storageType`. |

A custom backend is an `AsyncStorageLike`, whose methods may return promises:

```ts
interface AsyncStorageLike {
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}
```

Every package ships [`cookieStorage()`](/docs/cookies-and-ssr), which the server can read too; Nuxt adds `useCookieStorage()`, which reads and writes cookies on the server as well. `@smart-state/core/idb` adds [`indexedDBStorage()`](/docs/async-storage).

## Shared by key

Everything that uses a key sees one value: two components that never talk to each other, an island and a page, a React shell and a Vue widget. A write in one updates the others in the same tick. There is no provider to mount.

```tsx fw=react
function ThemeToggle() {
  const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme' })
  return <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>{theme}</button>
}

function Header() {
  const [theme] = useSmartState('light', { persist: true, storageKey: 'theme' })
  return <header className={theme}>…</header>
}
```

```vue fw=vue
<!-- ThemeToggle.vue -->
<script setup lang="ts">
const [theme] = useState('light', { persist: true, storageKey: 'theme' })
</script>
<template>
  <button @click="theme = theme === 'dark' ? 'light' : 'dark'">{{ theme }}</button>
</template>

<!-- Header.vue: the same key, the same value -->
<script setup lang="ts">
const [theme] = useState('light', { persist: true, storageKey: 'theme' })
</script>
<template>
  <header :class="theme">…</header>
</template>
```

```tsx fw=solid
function ThemeToggle() {
  const [theme, setTheme] = createSmartState('light', { persist: true, storageKey: 'theme' })
  return <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>{theme()}</button>
}

function Header() {
  const [theme] = createSmartState('light', { persist: true, storageKey: 'theme' })
  return <header class={theme()}>…</header>
}
```

```ts fw=svelte
// theme.svelte.ts: one module, imported by every component that needs it
import { smartState } from '@smart-state/svelte'

export const theme = smartState('light', { persist: true, storageKey: 'theme' })

// or call smartState with the same key in each component:
// they share one value either way
```

```ts fw=vanilla
const a = createSmartState('light', { persist: true, storageKey: 'theme' })
const b = createSmartState('light', { persist: true, storageKey: 'theme' })

b.subscribe((t) => console.log('b sees', t))
a.set('dark') // b sees dark
```

How the sharing works differs a little, by design:

- **React, Solid, Svelte and vanilla** share one store per key in the engine. The first initial value wins while the key is in use, and it is what `reset()` and `clear()` go back to; options from later users are merged in, and in development a `console.warn` flags a mismatch.
- **Vue** (and Nuxt) instances each keep their own ref and their own initial value, and tell the other users of the key in the tab directly, so they stay in step.
- Stores are per key *and* per backend: `'theme'` in `localStorage`, in `sessionStorage` and in a custom `storage` are three separate states.

## Values JSON cannot hold

Values are written as JSON. A `Set`, a `Map`, a `Date`, `NaN` or a `BigInt` needs a serializer:

```ts
{
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (v) => JSON.stringify([...v]),
  },
}
```

## Setting `undefined`

JSON has no `undefined`, so setting a persisted state to `undefined` removes the stored entry: the current tab sees `undefined`, while a reload or another tab sees the initial value. The same goes for an entry removed from outside, including `localStorage.clear()` in another tab.

## When something fails

Storage can be full, unreachable, or full of garbage. A read, write or sync that fails never throws into your component: it reaches `onError(error, context)`, with `context` one of `'read'`, `'write'` or `'sync'`. A value that cannot be read falls back to the initial value; if storage cannot be reached at all (Safari with cookies off, a sandboxed iframe), the state keeps working in memory. Without `onError` the failure is logged with `console.warn`.

```ts
{
  persist: true,
  storageKey: 'cart',
  onError: (error, context) => report(error, { context }),
}
```

## Memory

A key lives in memory only while something uses it: a mounted component, a selector, a listener. When the last one goes, a pending debounced write is flushed and the key is let go, so apps with ever-changing keys (`draft-${id}`) don't grow. The next user reads storage afresh. More in [By key, from anywhere](/docs/outside-react#memory).

## The storage format

With neither `ttl` nor `version`, the value is stored as its serialized self: `"dark"`, `{"density":"normal"}`. With either, it is wrapped in an envelope:

```json
{"__vss":1,"value":"\"dark\"","expires":1765200000000,"v":2}
```

`value` is the serialized value, `expires` a timestamp in milliseconds, `v` the version. Every package writes exactly these bytes and reads them back: see [One memory, every framework](/docs/one-memory).
