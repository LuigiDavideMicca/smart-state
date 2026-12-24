---
title: Persistence and storage
description: Storage keys, localStorage and sessionStorage, custom backends, serializers, errors, and one value shared by key across components.
group: Start
order: 30
---

Persistence is opt-in, per state: `persist: true` and a `storageKey`. The key names the entry in storage, and it is also the key the state is shared under: by every component, every root and every other framework on the page.

```ts
const [prefs, setPrefs] = createSmartState({ density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
  storageType: 'local', // the default; or 'session'
})
```

With persistence on, the stored value is read when the key's store is created, and written on every change. Without it, the state is a plain local signal: nothing stored, nothing shared.

## Which storage

| Option | Where the value goes |
| --- | --- |
| `storageType: 'local'` (default) | `localStorage`: survives reloads and browser restarts. |
| `storageType: 'session'` | `sessionStorage`: survives reloads, lives as long as the tab. |
| `storage: backend` | Any object with `getItem`, `setItem` and `removeItem`. Wins over `storageType`. |

The package ships one backend of its own: [`cookieStorage()`](/docs/solidstart#cookiestorage), a cookie the server can read.

## A backend of your own

A backend is an `AsyncStorageLike`, whose methods may return promises:

```ts
interface AsyncStorageLike {
  name?: string
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}
```

For example, one that logs every write:

```ts title=src/logged.ts
import type { StorageLike } from '@smart-state/solid'

export const logged: StorageLike = {
  name: 'logged',
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => {
    console.debug('stored', key)
    localStorage.setItem(key, value)
  },
  removeItem: (key) => localStorage.removeItem(key),
}
```

For a prefix in front of every key, so two apps on one origin stay apart, use [`configureSmartState`](https://smart-state.luigimicca.com/docs/app-settings).

Create the backend once, in a module, and pass the same object everywhere: the object, or its `name`, says which storage a state lives in.

With an async storage, such as [`indexedDBStorage()`](https://smart-state.luigimicca.com/docs/async-storage) from `@smart-state/core/idb`, the accessor returns the initial value until the stored one arrives; `hydrated()` says when. `memoryStorage()` and `fallbackStorage()` cover [storage that may be missing](https://smart-state.luigimicca.com/docs/persistence#when-storage-may-be-missing), and [`urlStorage()`](https://smart-state.luigimicca.com/docs/url-state) keeps a value in the URL.

## Shared by key

Every `createSmartState` on the same key and the same backend is one store. A write from any of them reaches all the others in the same tick:

```tsx
function ThemeToggle() {
  const [theme, setTheme] = createSmartState('light', { persist: true, storageKey: 'theme' })
  return <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>{theme()}</button>
}

function Shell(props: { children: JSX.Element }) {
  const [theme] = createSmartState('light', { persist: true, storageKey: 'theme' })
  return <div class={theme()}>{props.children}</div>
}
```

No context provider, no prop drilling. Two points to keep in mind:

- The first initial value of a key wins while the key is in use; options from later calls are merged in. See [The first initial value wins](/docs/signals-and-owners#the-first-initial-value-wins).
- The kind of storage is part of the identity: `'theme'` in `localStorage`, in `sessionStorage` and in each custom backend are separate states.

## Values JSON cannot hold

Values are stored as JSON. A `Set`, a `Map`, a `Date`, `NaN` or a `BigInt` needs a `serializer`:

```ts
const [tags, setTags] = createSmartState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw) as string[]),
    write: (value) => JSON.stringify([...value]),
  },
})

setTags((t) => new Set(t).add('solid')) // a new Set: see "Replace, don't mutate"
```

## Only part of a value

`partialize` leaves fields out of storage. What was left out comes back from the initial value:

```ts
import { omit, createSmartState } from '@smart-state/solid'

const [account] = createSmartState({ user: { name: '', token: '' }, theme: 'light' }, {
  persist: true,
  storageKey: 'account',
  partialize: omit('user.token'), // or pick('theme'), or a function
})
```

## Setting undefined

JSON has no `undefined`, so setting a persisted state to `undefined` removes its entry. This tab reads `undefined`; a reload or another tab reads the initial value. An entry removed from outside, `localStorage.clear()` in another tab included, brings the state back to its initial value as well.

## When storage fails

Storage can be full, blocked or full of garbage. A failed read, write or sync never throws into your component: it is passed to `onError(error, context)`, where `context` is `'read'`, `'write'` or `'sync'`. A value that cannot be read falls back to the initial value. If storage cannot be reached at all (a sandboxed iframe, a browser with storage disabled), the state keeps working in memory. Without `onError`, failures are logged with `console.warn`.

```ts
const [cart, setCart] = createSmartState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  onError: (error, context) => reportError(error, { context }),
})
```

## What is stored

With neither `ttl` nor `version`, the entry is the serialized value: `"dark"`, `{"density":"normal"}`. With either, it is a small envelope:

```json
{"__vss":1,"value":"\"dark\"","expires":1767225600000,"v":2}
```

Every package of the family writes exactly these bytes, so a value stored by a React or Vue version of your app reads the same here. The format is described in full on the family site: [One memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).
