---
title: By key, outside components
description: Read, write, reset, clear and listen to a keyed state from any module, and what happens to a key's memory.
group: Guides
order: 100
---

A keyed state can be reached without its object: from an API client, a logout handler, analytics code, a widget written in another framework. `@smart-state/svelte` exports five functions that take a `storageKey`, the same five every package of the family shares.

```ts title=src/lib/auth.ts
import { clearSmartState, resetSmartState, setSmartState } from '@smart-state/svelte'

export async function logout() {
  await fetch('/api/logout', { method: 'POST' })
  clearSmartState('session') // entry removed, every reader back to the initial value
  clearSmartState('cart')
  resetSmartState('filters') // back to the initial value, and that is stored
}

export function preferDark() {
  setSmartState('theme', 'dark') // every component reading 'theme' updates
}
```

## The five functions

| Function | What it does |
| --- | --- |
| `getSmartState(key)` | The current value, or `undefined`. |
| `setSmartState(key, next)` | Sets a value, or updates from the current one with a function. |
| `resetSmartState(key)` | `reset()`: back to the initial value, persisted. |
| `clearSmartState(key)` | `clear()`: entry removed, back to the initial value. |
| `subscribeSmartState(key, listener)` | Calls `listener(value)` on every change; returns the unsubscribe function. |

They act on the first storage the key was used in. Pass `{ storageType: 'session' }` or `{ storage }` as the last argument to choose another.

The functions the whole family shares are exported too: `loadSmartState` and `declareSmartState`, `clearSmartStates` and `smartStateKeys`, `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`. The [family's reference](https://smart-state.luigimicca.com/docs/api#functions) describes each one.

## A key has to be known first

These functions address a key that a `smartState` has already used in this page: that is where its initial value, its storage and its options come from. Until then, `getSmartState` returns `undefined`, and the setters do nothing.

In practice the components that show a value create its state early, so a logout handler finds every key it clears. If a function might run before anything has used a key, declare the key in a module of its own with `declareSmartState(initial, options)`.

On the server they always do nothing, and `getSmartState` returns `undefined`: the server never shares state between requests. Call them from the browser, in event handlers, effects or browser-only code.

## Listening

```ts
import { subscribeSmartState } from '@smart-state/svelte'

const stop = subscribeSmartState<Item[]>('cart', (items) => {
  analytics.track('cart', { size: items.length })
})
```

`subscribeSmartState` can be called before anything uses the key: the listener starts receiving changes once something does. It is called on changes only, not with the current value; for that, read `getSmartState(key)` first. While it listens, the key's state stays in memory, with its tab sync and its ttl timer running.

Inside a component you rarely need it: read `.current` of a state on the same key, and Svelte tracks it for you.

## The core, for code with no component

`smartState` lives while something reads it, and for a second after. For a store that should stay alive on its own, with its debounced writes, its ttl timer and its tab sync running whether or not anything subscribes, the engine's `createSmartState` is the tool. The package exports it:

```ts title=src/lib/telemetry.ts
import { createSmartState } from '@smart-state/svelte'

export const queue = createSmartState<string[]>([], {
  persist: true,
  storageKey: 'telemetry-queue',
  writeDebounce: 1000,
})

queue.set((events) => [...events, 'opened'])
queue.get()
queue.destroy() // flushes a pending write and frees the key if nothing else uses it
```

It is the same store: a `smartState` on `'telemetry-queue'` in a component reads and writes this value.

## Memory

A key's store lives while something uses it: a template reading `.current`, a `$theme`, a `subscribeSmartState` listener, a core state not yet destroyed. When the last one goes, a pending write is flushed and the store is freed, so keys like `draft:${id}` do not pile up as the user moves around the app.

The key's initial value and options are remembered, so afterwards:

- `getSmartState` reads the value from storage with the same decoding: what another tab wrote in between is seen, and an expired value reads as the initial value;
- the setters write storage as before, at once even with `writeDebounce`, since there is nothing to wait for;
- the next `smartState` on the key starts a fresh store, with its own initial value and options.
