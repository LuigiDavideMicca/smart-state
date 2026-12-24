---
title: Settings for the whole app
description: "configureSmartState: a key prefix, one onError for every state, and persistence inside a Web Worker."
group: Features
order: 152
---

`configureSmartState()` sets what every persisted state on the page shares. Call it once, before the first state is made.

```ts check
import { configureSmartState } from '@smart-state/core'

configureSmartState({
  prefix: 'shop:',
  onError: (error, context, storageKey) => {
    console.warn(`smart-state: ${context} of ${storageKey} failed`, error)
  }
})
```

Every package exports it. In Nuxt, set the prefix with the module's [`prefix` option](/docs/api/nuxt#module-options), which covers the server too.

## A prefix for every key

With `prefix: 'shop:'`, a state with `storageKey: 'theme'` is stored as `shop:theme`. Your code keeps writing `'theme'`. The prefix keeps two apps on one origin apart, and lets [`clearSmartStates`](/docs/consent#deleting-what-was-stored) find everything the app stored.

- `readSmartCookie` and `readSmartUrl` use the prefix too, so configure it on the server as well. In Next.js, `@smart-state/react/server` exports `configureSmartState`.
- Broadcast channels carry the prefixed key, so the two apps do not hear each other.
- Adding a prefix to an app that is already live changes where it looks: values stored without it are no longer read.

## One error handler

`onError(error, context, storageKey)` receives the failures of every state that has no `onError` of its own. `context` is `'read'`, `'write'` or `'sync'`.

## In a Web Worker

A worker has no `window`, so states there behave as on a server and store nothing. `client: true` says the code runs on a user's device. A worker has no `localStorage` either: persist with [IndexedDB](/docs/async-storage).

```ts check
import { configureSmartState, createSmartState } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'

// worker.ts
configureSmartState({ client: true })

export const queue = createSmartState<string[]>([], {
  persist: true,
  storageKey: 'queue',
  storage: indexedDBStorage(),
  syncTabs: true // the page and the worker follow each other
})
```

Never set `client: true` on a server: states would be shared between requests.
