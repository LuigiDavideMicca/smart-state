---
title: By key, from anywhere
description: Read, write, reset, clear and listen to keyed state outside components, and what happens to a key's memory.
group: Features
order: 150
---

Keyed state is reachable from anywhere: an event handler, an API client, a router guard, analytics glue, an island of another framework. The React, Solid, Svelte and vanilla packages all export the same five functions, from the engine they share.

```ts
import { clearSmartState, getSmartState, resetSmartState, setSmartState } from '@smart-state/core'
// or from @smart-state/react, @smart-state/solid, @smart-state/svelte: the same functions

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

## A key has to be known first

These functions address a key that a state has used: that is where its initial value and its options come from. Until then, `getSmartState` returns `undefined`, and `setSmartState`, `resetSmartState` and `clearSmartState` do nothing. On the server they always do nothing: the server never shares state between requests.

Vue instances are not stores of the engine, so a key used only from Vue is not known to these functions; a Vue `useState` does follow every change they make to a key the engine knows.

## A store without a framework

`createSmartState` from `@smart-state/core` is a state of its own, for code with no framework, or a module shared by several:

```ts
import { createSmartState } from '@smart-state/core'

export const cart = createSmartState<Item[]>([], { persist: true, storageKey: 'cart', syncTabs: true })

cart.subscribe((items) => (badge.textContent = String(items.length)))
cart.set((items) => [...items, item])
cart.get()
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
