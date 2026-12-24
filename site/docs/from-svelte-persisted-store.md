---
title: From svelte-persisted-store
description: "Replace persisted() with smartState(): options, stored data and the differences to know."
group: Reference
order: 194
---

This guide moves `persisted()` from `svelte-persisted-store` to `smartState()`. It was written against `svelte-persisted-store` 0.12.0. That package supports Svelte 3.48 and later; `@smart-state/svelte` needs Svelte 5.7 or later, so update Svelte first.

If a store in `localStorage` is all you need, `persisted()` does that well. The usual reasons to move are expiry, validation, migrations, debounced writes, cookies the server can read, or `.current` in runes code.

## Stored data

**With the default serializer, your users' values are read as they are.** `persisted()` writes `JSON.stringify(value)` under the key you give it. A `smartState` without `ttl` or `version` reads and writes the same JSON under the same key.

- **A custom `serializer`** such as `devalue` keeps working: pass its two functions under their new names, as below.
- **`beforeWrite` and `beforeRead`** change what is stored. Put them inside the `serializer`, and the stored strings stay the same.
- **A stored `null`** reads as the initial value in `persisted()`, and as `null` in `smartState`. If that matters, turn it back in `parse`.
- **A stored `undefined`** is the text `undefined` in `persisted()`, which is not JSON. Both fall back to the initial value and report the error. `smartState` removes the entry when you set `undefined`.
- **When you add `ttl` or `version`**, new writes go into an envelope, `{"__vss":1,"value":"…"}`. Values stored before are still read: an entry without an envelope has no expiry until the next write, and reaches `migrate` as version `0`. Going back to `persisted()` after that is not free: it would return the envelope object as the value.

## The call

```ts
// before
import { persisted } from 'svelte-persisted-store'

export const preferences = persisted('preferences', { theme: 'dark', pane: '50%' })
```

```ts
// after
import { smartState } from '@smart-state/svelte'

export const preferences = smartState({ theme: 'dark', pane: '50%' }, {
  persist: true,
  storageKey: 'preferences',
  syncTabs: true,
})
```

A `smartState` is a Svelte store too: `$preferences`, `preferences.set`, `update`, `subscribe`, `reset` and `get(preferences)` work as before. In runes code you can also read and assign `preferences.current`.

| `persisted()` | `smartState()` |
| --- | --- |
| `(key, initialValue, options)` | `(initialValue, { persist: true, storageKey: key, … })` |
| `storage: 'session'` | `storageType: 'session'` |
| `syncTabs`, on by default | `syncTabs: true`, off by default |
| `serializer: { parse, stringify }` | `serializer: { read, write }` |
| `onWriteError(error)` | `onError(error, 'write')` |
| `onParseError(raw, error)` | `onError(error, 'read')`, or `'sync'` for a value from another tab |
| `beforeRead`, `beforeWrite` | inside `serializer` |

With `devalue` and the two hooks:

```ts
import * as devalue from 'devalue'

smartState(initial, {
  persist: true,
  storageKey: 'preferences',
  serializer: {
    write: (value) => devalue.stringify(beforeWrite(value)),
    read: (raw) => beforeRead(devalue.parse(raw)),
  },
})
```

## What behaves differently

- **An entry removed in another tab** brings a `smartState` with `syncTabs` back to its initial value. `persisted()` ignores a removal.
- **Fields changed in place.** With a persisted store, `$preferences.theme = 'light'` writes the store, because Svelte calls `set` with the same object. `smartState` compares by identity and ignores an object it already holds. Assign a new one: `$preferences = { ...$preferences, theme: 'light' }`. The same goes for `bind:value={$preferences.theme}`.
- **While a page hydrates**, a `smartState` shows its initial value, as the server did, and the stored one once mounted.
- **While both are in use** on one key in one page, they do not see each other's writes. Move every use of a key in one change.
