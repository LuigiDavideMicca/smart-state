---
title: Outside React
description: Read, write, reset, clear and listen to keyed state from an API client or a loader, and what happens to a key's memory.
group: Guides
order: 100
---

Keyed state is reachable from code that is not a component: an API client, a router loader, a WebSocket handler, analytics glue, a widget in another framework. Write a key from there, and every component using it re-renders.

```ts
import { clearSmartState, getSmartState, resetSmartState, setSmartState } from '@smart-state/react'

setSmartState('theme', 'dark') // every component using 'theme' re-renders

// on logout, from an API client or a route loader
clearSmartState('token') // entry removed, components back to the initial value
resetSmartState('filters') // back to the initial value, persisted
```

| Function | What it does |
| --- | --- |
| `getSmartState(key)` | The current value, or `undefined`. |
| `setSmartState(key, next)` | A value or an updater, as with the hook's setter. |
| `resetSmartState(key)` | `reset()` from outside: back to the initial value, persisted. |
| `clearSmartState(key)` | `clear()` from outside: entry removed, back to the initial value. |
| `subscribeSmartState(key, listener)` | Calls `listener(value)` on every change; returns the unsubscribe function. |

The functions the whole family shares are exported too: `loadSmartState` and `declareSmartState`, `clearSmartStates` and `smartStateKeys`, `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`. The [family's reference](https://smart-state.luigimicca.com/docs/api#functions) describes each one.

They are plain functions, not hooks: call them anywhere, conditionally, in a loop, in a `setTimeout`.

## A key has to be known first

These functions address a key that a `useSmartState` has used: that is where its initial value and options come from. Before the first component using the key mounts, `getSmartState` returns `undefined`, and `setSmartState`, `resetSmartState` and `clearSmartState` do nothing. If code outside React may run first, make the key known with `declareSmartState(initial, options)` in a module of its own.

On the server they always do nothing and `getSmartState` returns `undefined`: the server never shares state between requests, so there is no "current value" outside a render.

## Listening

```ts
const unsubscribe = subscribeSmartState<Cart>('cart', (cart) => analytics.track('cart', cart))
```

`subscribeSmartState` works before any component uses the key: the listener starts receiving changes once one does. It runs only when the value actually changes, not on every write. While it listens, the key stays in memory.

## A store without React

For a state that has to live outside the component tree from the start (a module shared by React and non-React code, a plain script on the same page), use `createSmartState`. It is the same store: a `useSmartState` on the same key in the same page shares it.

```ts title=cart.ts
import { createSmartState } from '@smart-state/react'

export const cart = createSmartState<Item[]>([], { persist: true, storageKey: 'cart', syncTabs: true })

cart.subscribe((items) => (badge.textContent = String(items.length)))
cart.set((items) => [...items, item])
cart.get()
```

It stays alive, with its timers and its tab sync, until `cart.destroy()`. Code with no React in it can import the same function from `@smart-state/core`, the engine `@smart-state/react` runs on. The full API is on the [family site](https://smart-state.luigimicca.com/docs/api/core).

## Memory

A key's store lives only while something uses it: a mounted component, a `useSmartSelector` or a `subscribeSmartState` listener. When the last one goes, a pending debounced write is flushed and the store is freed, so apps with ever-changing keys (`draft:${id}`) don't grow.

The key's options and initial value are remembered, so after that:

- `getSmartState` reads the value from storage, decoded with the same options: a value changed by another tab meanwhile is seen, and an expired one reads as the initial value;
- `setSmartState`, `resetSmartState` and `clearSmartState` write storage as before, at once even with `writeDebounce`, since there is no component left to wait for;
- the next component to mount the key starts a fresh store: its own initial value and options apply, and anything that only lived in memory is gone. A value set to `undefined` (which removes the entry) comes back as the initial value, and a value storage refused to write (over quota, say) is lost.
