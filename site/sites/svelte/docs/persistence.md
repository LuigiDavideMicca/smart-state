---
title: Persistence and storage
description: Storage keys, localStorage and sessionStorage, custom backends, serializers and state shared by key across components.
group: Start
order: 30
---

Persistence is opt-in, one state at a time: `persist: true` and a `storageKey`. The key names the entry in storage, and it is also the key the value is shared under: by every component and module that uses it.

```ts
const prefs = smartState(
  { density: 'comfortable', sidebar: true },
  {
    persist: true,
    storageKey: 'prefs',
    storageType: 'local', // the default; or 'session'
  },
)
```

## Which storage

| Option | Where the value goes |
| --- | --- |
| `storageType: 'local'` (default) | `localStorage`: survives a reload and a browser restart. |
| `storageType: 'session'` | `sessionStorage`: survives a reload, lives as long as the tab. |
| `storage: backend` | Anything with `getItem`, `setItem` and `removeItem`. Wins over `storageType`. |

The value is read the first time `.current` is read in the browser, not before, and written on every change.

## Custom storage

A backend is any object with this shape, sync or async. Create it once, in a module, and pass the same object everywhere: the object, or its `name` if it has one, says which storage a state lives in.

```ts
interface AsyncStorageLike {
  name?: string
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}
```

The package ships `cookieStorage()`, a backend over `document.cookie` that the server can read with `readSmartCookie`. It is what [the SvelteKit recipe](/docs/sveltekit#the-cookie-recipe) is built on.

```ts
import { cookieStorage, smartState } from '@smart-state/svelte'

const locale = smartState('en', {
  persist: true,
  storageKey: 'locale',
  storage: cookieStorage({ days: 365 }),
})
```

With an async storage, such as [`indexedDBStorage()`](https://smart-state.luigimicca.com/docs/async-storage) from `@smart-state/core/idb`, `.current` is the initial value until the stored one arrives; `hydrated()` says when. `memoryStorage()` and `fallbackStorage()` cover [storage that may be missing](https://smart-state.luigimicca.com/docs/persistence#when-storage-may-be-missing), and [`urlStorage()`](https://smart-state.luigimicca.com/docs/url-state) keeps a value in the URL.

## Shared by key

Every `smartState` with the same `storageKey` (and the same storage) in the page is one value. A write in one updates the others at once, with no context and no provider:

```svelte title=ThemeToggle.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState('light', { persist: true, storageKey: 'theme' })
</script>

<button onclick={() => (theme.current = theme.current === 'dark' ? 'light' : 'dark')}>
  {theme.current}
</button>
```

```svelte title=Header.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  // the same key: the same value, updated when the toggle changes it
  const theme = smartState('light', { persist: true, storageKey: 'theme' })
</script>

<header class={theme.current}>…</header>
```

One store per key means a few rules:

- **The first initial value wins** while the key is in use, and it is what `reset()` and `clear()` go back to. Options from later users are merged in; in development a `console.warn` flags a key used with different options or initial values.
- **Keys are per storage.** `'theme'` in `localStorage`, in `sessionStorage` and in each custom `storage` are separate values.
- **Across frameworks too.** A state of any other framework on the same key in the same page is the same store: see [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory) on the family site.

### In a module

Calling `smartState` with the same key in each component works, but repeating the options gets tedious. Create it once in a module and import it:

```ts title=src/lib/theme.ts
import { smartState } from '@smart-state/svelte'

export type Theme = 'light' | 'dark'

export const theme = smartState<Theme>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})

export const toggleTheme = () => theme.set((t) => (t === 'dark' ? 'light' : 'dark'))
```

```svelte title=src/lib/ThemeToggle.svelte
<script lang="ts">
  import { theme, toggleTheme } from '$lib/theme'
</script>

<button onclick={toggleTheme}>{theme.current}</button>
```

The file can be plain `.ts`: smartState needs no rune. Name it `.svelte.ts` when the module uses `$state`, `$derived` or `$effect` itself. On the server a module-level state is one object for every request, so read it there but never set it: see [SvelteKit](/docs/sveltekit#module-level-state-on-the-server).

## Values JSON cannot hold

Values are stored as JSON. A `Set`, a `Map`, a `Date`, `NaN` or a `BigInt` needs a `serializer`:

```ts
const seen = smartState(new Set<string>(), {
  persist: true,
  storageKey: 'seen-tips',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw) as string[]),
    write: (value) => JSON.stringify([...value]),
  },
})

// a new Set per change: see "Replace objects, never mutate them"
seen.current = new Set([...seen.current, 'shortcuts'])
```

See [Runes and .current](/docs/runes#replace-objects-never-mutate-them) for why it is a new `Set`, not `.add()`.

## Only part of a value

`partialize` leaves fields out of storage. What was left out comes back from the initial value:

```ts
import { omit, smartState } from '@smart-state/svelte'

const account = smartState({ user: { name: '', token: '' }, theme: 'light' }, {
  persist: true,
  storageKey: 'account',
  partialize: omit('user.token'), // or pick('theme'), or a function
})
```

## Setting undefined

JSON has no `undefined`, so assigning `undefined` to a persisted state removes the stored entry: this tab sees `undefined`, while a reload or another tab sees the initial value. An entry removed from outside, by `localStorage.removeItem` or `localStorage.clear()` in another tab, brings the state back to its initial value too.

## When storage fails

Storage can be full, blocked or full of garbage. A read, write or sync that fails never throws into your component: it goes to `onError(error, context)`, where `context` is `'read'`, `'write'` or `'sync'`. A value that cannot be read falls back to the initial value, and if storage cannot be reached at all (Safari with storage blocked, a sandboxed iframe), the state keeps working in memory. Without `onError`, failures are logged with `console.warn`.

```ts
const cart = smartState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  onError: (error, context) => reportError(error, { context }),
})
```

## The stored format

With neither `ttl` nor `version`, the value is stored as its JSON: `"dark"`, `{"density":"compact"}`. With either, it goes in a small envelope:

```json
{"__vss":1,"value":"\"dark\"","expires":1767225600000,"v":2}
```

`value` is the serialized value, `expires` the [ttl](/docs/ttl)'s deadline in milliseconds, `v` the [version](/docs/validation-and-migrations#versions-and-migrations). Every package of the family writes exactly these bytes, so rewriting a page from React or Vue to Svelte keeps your users' data, as long as the key, the version and the serializer stay the same.
