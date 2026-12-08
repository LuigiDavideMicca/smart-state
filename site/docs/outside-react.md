Keyed state is reachable from anywhere: an event handler, an API client, a router guard, analytics glue, a non-React island.

```ts
import { getSmartState, setSmartState, resetSmartState, clearSmartState } from 'smart-state'

setSmartState('theme', 'dark') // every subscribed component re-renders

// on logout, from an API client or a router guard
clearSmartState('token')   // entry removed, components back to the initial value
resetSmartState('filters') // back to the initial value, persisted
```

| Function | What it does |
| --- | --- |
| `getSmartState(key)` | The current value, or `undefined`. |
| `setSmartState(key, next)` | A value or an updater, as with the hook's setter. |
| `resetSmartState(key)` | `reset()`: back to the initial value, persisted. |
| `clearSmartState(key)` | `clear()`: entry removed, back to the initial value. |
| `subscribeSmartState(key, listener)` | Calls `listener(value)` on every change; returns the unsubscribe function. |

## A key has to be known first

These functions address a key a `useSmartState` has used: that is where its initial value and its options come from. Before the first component using the key mounts, `getSmartState` returns `undefined`, and `setSmartState`, `resetSmartState` and `clearSmartState` do nothing. On the server they always do nothing, and `getSmartState` returns `undefined`: the server never shares state between requests.

## Listening

```ts
const unsubscribe = subscribeSmartState<Cart>('cart', (cart) => analytics.track(cart))
```

`subscribeSmartState` works before any component uses the key: the listener starts hearing changes once one does. It runs only when the value actually changes.

## Memory

A key's store lives only while something uses it: a mounted component, a `useSmartSelector` or a `subscribeSmartState` listener. When the last one goes, a pending debounced write is flushed and the store is freed, so apps with ever-changing keys (`draft-${id}`) don't grow.

The key's options and initial value are remembered, so after that:

- `getSmartState` reads the value from storage, decoded with the same options: a value changed by another tab meanwhile is seen, and an expired one reads as the initial value;
- `setSmartState`, `resetSmartState` and `clearSmartState` write storage as before, at once even with `writeDebounce`, since there is no component left to wait for;
- the next component to mount the key starts a fresh store: its own initial value and options apply, and anything that only lived in memory is gone. A value set to `undefined` (which removes the entry) comes back as the initial value, and a value that storage refused to write (because it was over quota, say) is lost.
