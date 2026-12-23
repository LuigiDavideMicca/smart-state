---
title: Async storage and IndexedDB
description: "IndexedDB, AsyncStorage or a server as storage: what changes when the value arrives later."
group: Features
order: 100
---

A storage may be asynchronous: IndexedDB, React Native's AsyncStorage, localForage, a server. Its `getItem`, `setItem` and `removeItem` return promises, and the state works the same way, with one difference: the stored value arrives after the first render.

## IndexedDB

`@smart-state/core/idb` ships one, about 0.4 kB:

```ts check
import { createSmartState } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'

export const drafts = createSmartState<string[]>([], {
  persist: true,
  storageKey: 'drafts',
  storage: indexedDBStorage(), // database "smart-state", store "kv"
  syncTabs: true // over a BroadcastChannel: IndexedDB fires no storage event
})
```

`indexedDBStorage({ dbName, storeName })` picks another database or object store. On the server it reads nothing and writes nothing.

## Any async storage

Anything with these three methods works, sync or async:

```ts check
import type { AsyncStorageLike } from '@smart-state/core'

const remote: AsyncStorageLike = {
  getItem: async (key) => (await fetch(`/api/prefs/${key}`)).text(),
  setItem: async (key, value) => void (await fetch(`/api/prefs/${key}`, { method: 'PUT', body: value })),
  removeItem: async (key) => void (await fetch(`/api/prefs/${key}`, { method: 'DELETE' }))
}
export default remote
```

## What changes with an async storage

- **The first value is the initial one.** The stored value replaces it once it arrives, and every listener is told. Use [the hydration API](/docs/hydration) to hold back UI that must not show the initial value.
- **A change made before the stored value arrives wins.** If the user types before IndexedDB answers, the typed value is kept and written; the stored one is dropped.
- **Writes are queued.** One write is in flight at a time, and the next one writes whatever the value is by then, so ten quick changes always end with the last one stored, however slow the storage.
- **`flush()` resolves when the writes have landed.**
- **`writeDebounce` can lose the last write when the page closes.** A page that is closing does not wait for a promise. With an async storage, keep the debounce short or call `flush()` when the user leaves a form; a development warning says so.

The serializer, `migrate` and a Standard Schema may be async too, with any storage: an async step makes hydration async in the same way.
