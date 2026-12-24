---
title: Persistence and storage
description: Storage keys, localStorage and sessionStorage, custom backends, serializers, errors and state shared by key across components.
group: Start
order: 20
---

Persistence is opt-in, one state at a time: `persist: true` and a `storageKey`. The key names the entry in storage, and every component on the page that uses it shares the same state.

```tsx
const [prefs, setPrefs] = useSmartState({ density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
})
```

## Which storage

| Option | Where the value goes |
| --- | --- |
| `storageType: 'local'` (default) | `localStorage`: survives a reload and a browser restart. |
| `storageType: 'session'` | `sessionStorage`: survives a reload, lives as long as the tab. |
| `storage: backend` | Anything with `getItem`, `setItem` and `removeItem`. Wins over `storageType`. |

A custom backend is an `AsyncStorageLike`, whose methods may return promises:

```ts
interface AsyncStorageLike {
  name?: string
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}
```

A synchronous storage is read inside a render, so the stored value shows in the first frame. An async one (IndexedDB, React Native's AsyncStorage) answers after it: the component shows the initial value first, and `useSmartHydrated(key)` says when the stored one is in. See [async storage](https://smart-state.luigimicca.com/docs/async-storage).

[`cookieStorage()`](/docs/cookies-and-ssr#cookiestorage) ships with the package, and the server can read it too. `memoryStorage()` and `fallbackStorage()` cover [storage that may be missing](https://smart-state.luigimicca.com/docs/persistence#when-storage-may-be-missing). `@smart-state/core` has [`indexedDBStorage()`](https://smart-state.luigimicca.com/docs/async-storage) and [`urlStorage()`](https://smart-state.luigimicca.com/docs/url-state).

## Shared by key

Keyed state lives in one store per key, outside React, and every component using the key subscribes to it. Two components that never pass a prop to each other see the same value, and a write in one re-renders the other in the same tick. There is no provider to mount and nothing to wire at the root.

```tsx
function ThemeToggle() {
  const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme' })
  return <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>{theme}</button>
}

function Header() {
  const [theme] = useSmartState('light', { persist: true, storageKey: 'theme' })
  return <header className={theme}>…</header>
}
```

Compared with lifting state into a Context: nothing above these components re-renders, and the only components that do are the ones reading `theme`. To re-render on a part of a larger value only, use a [selector](/docs/selectors).

Stores are per key *and* per backend: `'theme'` in `localStorage`, in `sessionStorage` and in a custom `storage` are three separate stores. A custom storage is told apart by its object, or by its `name` if it has one, so create it once, outside the component, and pass the same object everywhere. `cookieStorage()`, `indexedDBStorage()` and `urlStorage()` have a name and can be written inline. `getSmartState`, `useSmartSelector` and the other keyed functions address the first storage a key was used in; pass `{ storageType: 'session' }` or `{ storage }` as their last argument to choose another.

### When components disagree

Components sharing a key should pass the same options and the same initial value. When they don't:

- the first initial value wins while the key is in use, and it is what `reset()` and `clear()` go back to;
- options from later components are merged in, and so are options that change on a re-render, such as a new `onError` closure or a toggled `syncTabs`;
- in development, a `console.warn` names the key.

The simplest way to never disagree is a custom hook per key:

```tsx title=usePrefs.ts
import { useSmartState } from '@smart-state/react'

const defaults = { density: 'normal' as 'normal' | 'compact', sidebar: true }

export const usePrefs = () =>
  useSmartState(defaults, { persist: true, storageKey: 'prefs', mergeDefaults: true })
```

## Values JSON cannot hold

Values are written as JSON by default. A `Set`, a `Map`, a `Date`, `NaN` or a `BigInt` needs a `serializer`:

```tsx
useSmartState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (tags) => JSON.stringify([...tags]),
  },
})
```

The serializer runs before validation on the way in, so a [`schema`](/docs/validation-and-migrations) sees the `Set`, not the array.

## Only part of a value

`partialize` leaves fields out of storage. What was left out comes back from the initial value:

```tsx
import { omit, useSmartState } from '@smart-state/react'

useSmartState({ user: { name: '', token: '' }, theme: 'light' }, {
  persist: true,
  storageKey: 'account',
  partialize: omit('user.token'), // or pick('theme'), or a function
})
```

## Setting `undefined`

JSON has no `undefined`, so setting a persisted state to `undefined` removes its entry: this tab sees `undefined`, while a reload or another tab sees the initial value. An entry removed from outside behaves the same, `localStorage.clear()` in another tab included. To go back to the initial value on purpose, call `clear()`.

## When something fails

Storage can be full, blocked (some private modes, a sandboxed iframe) or full of garbage. A read, a write or a sync that fails never throws into your render: it reaches `onError(error, context)`, with `context` one of `'read'`, `'write'` or `'sync'`. A value that cannot be read falls back to the initial value; if storage cannot be reached at all, the state keeps working in memory. Without `onError`, the failure is logged with `console.warn`.

```tsx
useSmartState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  onError: (error, context) => reportError(error, { tags: { context } }),
})
```

## Memory

A key's store lives only while something uses it: a mounted component, a `useSmartSelector`, a `subscribeSmartState` listener. When the last one goes, a pending debounced write is flushed and the store is freed, so ever-changing keys (`draft:${id}`) don't pile up in memory. StrictMode's double mount and unmount keeps components on one store. What the by-key functions do with a freed key is in [Outside React](/docs/outside-react#memory).

## The storage format

With neither `ttl` nor `version`, a value is stored as its serialized self: `"dark"`, `{"density":"normal"}`. With either, it goes in a small envelope:

```json
{"__vss":1,"value":"\"dark\"","expires":1767225600000,"v":2}
```

`value` is the serialized value, `expires` a timestamp in milliseconds, `v` the version. Every package of the smart-state family writes these same bytes, locked by fixture tests: a React app and a Vue, Solid or Svelte widget on one origin read each other's state. See [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).
