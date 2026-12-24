---
title: Async storage and IndexedDB
description: "IndexedDB, AsyncStorage or a server as storage: what changes when the value arrives later."
group: Features
order: 100
---

A storage may be asynchronous: IndexedDB, React Native's AsyncStorage, localForage, a server. Its `getItem`, `setItem` and `removeItem` return promises, and the state works the same way, with one difference: the stored value arrives after the first render.

## IndexedDB

`@smart-state/core/idb` ships one:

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

`indexedDBStorage({ dbName, storeName })` picks another database or object store. A write counts as landed once the transaction is on disk. On the server it reads nothing and writes nothing.

## Any async storage

Anything with these three methods works, sync or async. `getItem` returns `null` when there is nothing:

```ts check
import type { AsyncStorageLike } from '@smart-state/core'

const remote: AsyncStorageLike = {
  name: 'prefs-api',
  getItem: async (key) => {
    const response = await fetch(`/api/prefs/${key}`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`prefs: ${response.status}`)
    return response.text()
  },
  setItem: async (key, value) => void (await fetch(`/api/prefs/${key}`, { method: 'PUT', body: value })),
  removeItem: async (key) => void (await fetch(`/api/prefs/${key}`, { method: 'DELETE' }))
}
export default remote
```

## React Native

Pass React Native's AsyncStorage as `storage`: it has the same three methods.

```tsx
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSmartState } from '@smart-state/react'

const [theme, setTheme] = useSmartState('light', {
  persist: true,
  storageKey: 'theme',
  storage: AsyncStorage,
})
```

The engine is written for this case, a `window` that has no events, and a test covers such a window. We have not run it on a device. No page is hidden or closed there, so nothing flushes a debounced write when the app goes to the background: call `flush()` from an `AppState` listener, or leave `writeDebounce` out.

## What changes with an async storage

- **The first value is the initial one.** The stored value replaces it once it arrives, and every listener is told. Use [the hydration API](/docs/hydration) to hold back UI that must not show the initial value.
- **A value set before the stored one arrives wins.** If the user types before IndexedDB answers, the typed value is kept and written; the stored one is dropped.
- **An updater set before then runs on the stored value.** `set((n) => n + 1)` first shows a result based on the initial value, then runs again on the stored value when it arrives, so nothing stored is lost.
- **Writes are queued.** One write is in flight at a time, and the next one writes whatever the value is by then, so ten quick changes always end with the last one stored, however slow the storage.
- **`flush()` resolves when the writes have landed.**
- **`writeDebounce` can lose the last write when the page closes.** A page that is closing does not wait for a promise. With an async storage, keep the debounce short or call `flush()` when the user leaves a form; a development warning says so.

To read an async state once, from code outside components, use [`loadSmartState(key)`](/docs/outside-react#declare-a-key-before-using-it): it resolves with the value after the read.

The serializer, `migrate` and a Standard Schema may be async too, with any storage: an async step makes hydration async in the same way.
