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

A backend is a `StorageLike`, the synchronous half of the Web Storage API:

```ts
interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}
```

For example, a prefix in front of every key, so two apps on one origin stay apart:

```ts title=src/prefixed.ts
import type { StorageLike } from '@smart-state/solid'

export const prefixed = (prefix: string, target: Storage = localStorage): StorageLike => ({
  getItem: (key) => target.getItem(prefix + key),
  setItem: (key, value) => target.setItem(prefix + key, value),
  removeItem: (key) => target.removeItem(prefix + key),
})
```

Create the backend once, in a module, and pass the same object everywhere: a key has one store for custom storage, and that store keeps the backend it was created with. Backends are synchronous by design. For IndexedDB or another async store, `makePersisted` from `@solid-primitives/storage` is the better fit.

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
- The kind of storage is part of the identity: `'theme'` in `localStorage`, in `sessionStorage` and in a custom backend are three separate states.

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
