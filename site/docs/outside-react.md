---
title: By key, from anywhere
description: Read, write, reset, clear and listen to keyed state outside components, and what happens to a key's memory.
group: Features
order: 150
---

Keyed state is reachable from anywhere: an event handler, an API client, a router guard, analytics glue, an island of another framework. Every package exports the same functions, from the engine they share.

```ts
import { clearSmartState, getSmartState, resetSmartState, setSmartState } from '@smart-state/core'
// or from your framework's package: the same functions

setSmartState('theme', 'dark') // everything using 'theme' updates

// on logout, from an API client or a router guard
clearSmartState('token') // entry removed, back to the initial value
resetSmartState('filters') // back to the initial value, persisted
```

| Function | What it does |
| --- | --- |
| `getSmartState(key)` | The current value, or `undefined`. |
| `setSmartState(key, next)` | A value or an updater, as with a state's setter. |
| `resetSmartState(key)` | `reset()`: back to the initial value, persisted. |
| `clearSmartState(key)` | `clear()`: entry removed, back to the initial value. |
| `subscribeSmartState(key, listener)` | Calls `listener(value)` on every change; returns the unsubscribe function. |
| `loadSmartState(key)` | A promise of the value, once storage has been read. |
| `declareSmartState(initial, options)` | Gives a key its initial value and options, without making a state. |
| `clearSmartStates(match?)`, `smartStateKeys()` | Every key at once: see [deleting what was stored](/docs/consent#deleting-what-was-stored). |

## A key has to be known first

These functions address a key that a state has used: that is where its initial value and its options come from. Until then, `getSmartState` returns `undefined`, and `setSmartState`, `resetSmartState` and `clearSmartState` do nothing. On the server they always do nothing: the server never shares state between requests.

## Declare a key before using it

When code outside components may run first, declare the key in a module of its own:

```ts check
import { declareSmartState, loadSmartState, setSmartState } from '@smart-state/core'

declareSmartState('', { persist: true, storageKey: 'token', ttl: 15 * 60 * 1000 })

setSmartState('token', 'abc') // works: the key is known

export async function authHeader() {
  return { authorization: `Bearer ${await loadSmartState<string>('token')}` }
}
```

The declaration reads nothing and keeps nothing alive. `loadSmartState` waits for the first read, which matters with an [async storage](/docs/async-storage); with `localStorage` it resolves right away. On the server a declaration does nothing.

## One key in two storages

`'draft'` in `localStorage` and `'draft'` in `sessionStorage` are two states. By default these functions address the first one the page used. Pass where the key lives as the last argument to choose:

```ts
getSmartState('draft', { storageType: 'session' })
setSmartState('draft', '', { storageType: 'session' })
clearSmartState('draft', { storage: myStorage })
```

Selectors and the hydration functions take it too.

## A store without a framework

`createSmartState` from `@smart-state/core` is a state of its own, for code with no framework, or a module shared by several:

```ts
import { createSmartState } from '@smart-state/core'

export const cart = createSmartState<Item[]>([], { persist: true, storageKey: 'cart', syncTabs: true })

cart.subscribe((items) => (badge.textContent = String(items.length)))
cart.set((items) => [...items, item])
cart.get()
cart.select((items) => items.length, (n) => (badge.title = `${n} items`)) // only when the count changes
cart.destroy() // lets go: flushes a pending write, frees the key if nothing else uses it
```

## Listening

```ts
const unsubscribe = subscribeSmartState<Cart>('cart', (cart) => analytics.track(cart))
```

`subscribeSmartState` works before anything uses the key: the listener starts hearing changes once something does. It runs only when the value actually changes.

## Memory

A key's store lives only while something uses it: a mounted component, a selector, a listener. When the last one goes, a pending debounced write is flushed and the store is freed, so apps with ever-changing keys (`draft-${id}`) don't grow.

The key's options and initial value are remembered, so after that:

- `getSmartState` reads the value from storage, decoded with the same options: a value changed by another tab meanwhile is seen, and an expired one reads as the initial value;
- `setSmartState`, `resetSmartState` and `clearSmartState` write storage as before, at once even with `writeDebounce`, since there is nothing left to wait for;
- the next user of the key starts a fresh store: its own initial value and options apply, and anything that only lived in memory is gone. A value set to `undefined` (which removes the entry) comes back as the initial value, and a value that storage refused to write (because it was over quota, say) is lost.
