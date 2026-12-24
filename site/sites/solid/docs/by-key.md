---
title: By key, outside components
description: getSmartState, setSmartState, resetSmartState, clearSmartState and subscribeSmartState, stores in createRoot, and a key's memory.
group: Guides
order: 90
---

A keyed state is reachable from code that is not a component: an API client, a router guard, a logout handler, analytics glue. `@smart-state/solid` re-exports five functions from `@smart-state/core` that work by key, on the same store your components use.

```ts
import { clearSmartState, getSmartState, resetSmartState, setSmartState } from '@smart-state/solid'

setSmartState('theme', 'dark') // every component reading 'theme' updates

// on logout, from the API client
clearSmartState('token') // entry removed, back to the initial value
resetSmartState('filters') // back to the initial value, and persisted
```

## The five functions

| Function | What it does |
| --- | --- |
| `getSmartState(key)` | The current value, or `undefined`. |
| `setSmartState(key, next)` | A value or an updater, like the setter. |
| `resetSmartState(key)` | The state's `reset()`: back to the initial value, persisted. |
| `clearSmartState(key)` | The state's `clear()`: entry removed, back to the initial value. |
| `subscribeSmartState(key, listener)` | Calls `listener(value)` on each change; returns the function that stops it. |

The functions the whole family shares are exported too: `loadSmartState` and `declareSmartState`, `clearSmartStates` and `smartStateKeys`, `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`. The [family's reference](https://smart-state.luigimicca.com/docs/api#functions) describes each one.

Importing them from `@smart-state/core` instead gives the same functions on the same store.

## A key has to be known first

These functions act on a key that a state has used in this page: the key's initial value and options come from that state. Before any `createSmartState` on the key, `getSmartState` returns `undefined`, and the setters do nothing. `declareSmartState(initial, options)` makes a key known without a state. On the server they always do nothing, since nothing is shared between requests there.

After the last component using a key unmounts, the key is still known: its options and initial value are remembered, so `getSmartState` reads storage with them, and the setters write storage, at once even with `writeDebounce`.

## Listening

`subscribeSmartState` works before anything uses the key, and starts receiving changes once something does. The listener runs only when the value actually changes. In a component or a root, end it with `onCleanup`:

```tsx
import { onCleanup } from 'solid-js'
import { subscribeSmartState } from '@smart-state/solid'

function CartAnalytics() {
  const stop = subscribeSmartState<Item[]>('cart', (items) => track('cart', { size: items.length }))
  onCleanup(stop)
  return null
}
```

To show a key's value in JSX, use `createSmartState` with the same key instead: it is an accessor, and it gives the right value while hydrating.

## A store in createRoot

For state that belongs to the app rather than to a component, build it once in a `createRoot`. Memos and effects next to it have an owner, and `dispose` releases it all:

```ts title=src/stores/session.ts
import { createMemo, createRoot } from 'solid-js'
import { createSmartState } from '@smart-state/solid'

type Session = { user: string; token: string } | null

export const session = createRoot((dispose) => {
  const [current, setCurrent, { clear }] = createSmartState<Session>(null, {
    persist: true,
    storageKey: 'session',
    ttl: 30 * 60 * 1000,
    syncTabs: 'broadcast',
  })
  const signedIn = createMemo(() => current() !== null)
  return { current, signedIn, signIn: setCurrent, signOut: clear, dispose }
})
```

Any component can import `session` and read `session.signedIn()`; any module can call `session.signOut()`, or `clearSmartState('session')`, which does the same. Before doing this in a server-rendered app, read [Module-level state on the server](/docs/solidstart#module-level-state-on-the-server).

## Without Solid at all

For code with no Solid in it (a web worker's host page, a plain script, a small library), `@smart-state/core` has a `createSmartState` of its own that returns an object instead of a tuple:

```ts
import { createSmartState } from '@smart-state/core'

const cart = createSmartState<Item[]>([], { persist: true, storageKey: 'cart' })

cart.subscribe((items) => (badge.textContent = String(items.length)))
cart.set((items) => [...items, item])
cart.get()
cart.destroy() // stop listening, flush a pending write, free the key if nothing else uses it
```

It shares the key with your Solid components. Add `@smart-state/core` to your own dependencies to import it (`npm install @smart-state/core`): your package manager keeps one copy for both. It stays alive until `destroy()`, whether or not anything listens. Its full API is on the family site: [`@smart-state/core`](https://smart-state.luigimicca.com/docs/api/core).

## Memory

A key's store lives while something uses it: a component, a root, a `subscribeSmartState` listener. When the last one goes, a pending write is flushed and the store is freed, so apps with keys that change per document or per user don't grow. The next user of the key reads storage afresh, with its own initial value and options. A value that only lived in memory is gone by then: a state set to `undefined`, which removes the stored entry, comes back as the initial value.
