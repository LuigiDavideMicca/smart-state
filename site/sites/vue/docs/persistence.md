---
title: Persistence and storage
description: Storage keys, localStorage and sessionStorage, custom backends and serializers, deepWatch and shallow, defaults for new fields, reset and clear.
group: Start
order: 20
---

Persistence takes two options: `persist: true` and a `storageKey`. The value is read from storage when the state is created, and written back on every change.

```ts
const [user, setUser] = useState({ name: 'Ada' }, {
  persist: true,
  storageKey: 'user',
  storageType: 'local' // 'local' (the default) or 'session'
})
```

## Where it is stored

`storageType` picks `localStorage` (the default) or `sessionStorage`. Where the browser refuses web storage altogether, as Safari does with cookies blocked, or a sandboxed iframe, reaching `window.localStorage` throws: the error goes to `onError`, and the state lives in memory.

### Any storage, sync or async

Anything with `getItem`, `setItem` and `removeItem` works as a backend through the `storage` option. It takes precedence over `storageType`. Create it once, in a module, and pass the same object everywhere: the object, or its `name` if it has one, says which storage a state lives in.

```ts
import { memoryStorage, useState } from '@smart-state/vue'

const inMemory = memoryStorage() // once: for the life of the page

const [filters] = useState({ q: '' }, { persist: true, storageKey: 'filters', storage: inMemory })
```

[`cookieStorage()`](/docs/cookies-and-ssr#cookie-storage) keeps values that travel with every request, so the server can render them. `memoryStorage()` and `fallbackStorage()` cover [storage that may be missing](https://smart-state.luigimicca.com/docs/persistence#when-storage-may-be-missing), and `@smart-state/core` has [`indexedDBStorage()`](https://smart-state.luigimicca.com/docs/async-storage) and [`urlStorage()`](https://smart-state.luigimicca.com/docs/url-state). With an async storage the state shows its initial value until the stored one arrives; `hydrated()` says when.

## What ends up in storage

With neither `ttl` nor `version`, the stored string is the serializer's output, JSON by default: `useState({ n: 1 }, …)` stores `{"n":1}`. With either, the value goes in a small envelope that carries the expiry and the version:

```json
{"__vss":1,"value":"{\"n\":1}","expires":1767225600000,"v":2}
```

Both forms are read back, so values stored before you added a `ttl` or a `version` keep working. Every package of the smart-state family writes these same bytes, so a React or Svelte app on the same origin reads what your Vue app stored: see [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).

## Custom serializers

JSON has no `Date`, `Map`, `Set` or `NaN`. For those, pass a `serializer`:

```ts
const [tags, setTags] = useState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (value) => JSON.stringify([...value])
  }
})
```

`write` must be deterministic: the same value always gives the same string. That is how a value arriving from another tab is recognised and not written back.

## One key, one state in a tab

Every `useState` persisting under the same storage and the same key, in the same tab, stays in sync on its own, with or without `syncTabs`. Two components reading `'cart'` see the same cart, and an edit in either reaches the other at once. The same key in two backends is two states: `'cart'` in `localStorage` and `'cart'` in `sessionStorage` do not mix.

To keep other tabs in step too, add [`syncTabs`](/docs/cross-tab-sync).

The first call's initial value wins while the key is in use, and options from later calls are merged in, with a warning in development when they differ.

## Only part of a value

`partialize` leaves fields out of storage. What was left out comes back from the initial value:

```ts
import { omit, useState } from '@smart-state/vue'

const [account] = useState({ user: { name: '', token: '' }, theme: 'light' }, {
  persist: true,
  storageKey: 'account',
  partialize: omit('user.token') // or pick('theme'), or a function
})
```

## Defaults for new fields

Added a field to a persisted object? `mergeDefaults` fills the gap in data stored before it existed:

```ts
const [prefs] = useState({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true // shallow: { ...defaults, ...stored }
})
```

The merge is shallow, and only happens when both the stored value and the initial value are plain objects. For nested objects, pass `mergeDeep`, exported by the package, or a function of your own, `(stored, defaults) => merged`.

It runs after `migrate`, `schema` and `parse`, so it only ever sees a value that passed them.

## Nested edits and deepWatch

The state is a deep `ref`, so an in-place edit such as `cart.value.items.push(item)` updates the screen. By default it is not written to storage, though: only a new value is.

```ts
setCart((c) => ({ ...c, items: [...c.items, item] })) // written
cart.value = { ...cart.value, total: 3 }               // written
cart.value.items.push(item)                            // on screen, not stored
```

Pass `deepWatch: true` to persist in-place edits too. That is what makes `v-model="prefs.name"` on a persisted object work, and it also catches an edit made just before the component unmounts. It costs a deep watcher, which walks the whole value on every change: keep it for small objects, and replace the value for large ones.

```vue title=Prefs.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [prefs] = useState({ compact: false, perPage: 20 }, {
  persist: true,
  storageKey: 'prefs',
  deepWatch: true
})
</script>

<template>
  <label><input v-model="prefs.compact" type="checkbox" /> Compact rows</label>
  <input v-model.number="prefs.perPage" type="number" />
</template>
```

## Shallow state

`shallow: true` makes the state a `shallowRef`. Vue then tracks only `.value` itself, which is cheaper for large lists or objects you always replace whole. Persistence follows the same rule: a new value is written.

```ts
const [rows, setRows] = useState<Row[]>([], { persist: true, storageKey: 'rows', shallow: true })

setRows((current) => [...current, row]) // a new array: rendered and written
```

## Reset, clear and undefined

```ts
const [filters, setFilters, { reset, clear }] = useState(defaultFilters, {
  persist: true,
  storageKey: 'filters'
})

reset() // back to the initial value, and that value is persisted
clear() // removes the stored entry and goes back to the initial value
```

The initial value is copied, never shared. Deep edits to the state leave `defaultFilters` untouched, so `reset()` always goes back to the real defaults, and two states built from one constant stay independent. Plain objects and arrays are copied at any depth; class instances, functions and `markRaw` objects are kept as they are.

Setting `undefined` removes the entry instead of storing it. Instances in the same tab see `undefined` too; other tabs see the initial value, as a reload would.

## When something fails

Reading, writing and syncing never throw into your component. A full storage quota, a value that fails to parse or a serializer that throws are reported to `onError(error, context)`, with `context` one of `'read'`, `'write'` or `'sync'`. Without `onError` they are logged with `console.warn`, under a `[smart-state]` prefix.

```ts
useState(initial, {
  persist: true,
  storageKey: 'big',
  onError: (error, context) => report(`storage ${context} failed`, error)
})
```
