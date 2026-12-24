---
title: From usehooks-ts
description: "Replace useLocalStorage with useSmartState: what maps to what, and what happens to the values already stored."
group: Reference
order: 192
---

This guide moves `useLocalStorage` from `usehooks-ts` to `useSmartState`. It was written against `usehooks-ts` 3.1.1. The same steps apply to its `useSessionStorage`, with `storageType: 'session'`.

If `useLocalStorage` does all you need, there is no reason to move. The usual reasons are expiry, validation, migrations, debounced writes or a value the server can render.

## Stored data

**With the default serializer, your users' values are read as they are.** `useLocalStorage` writes `JSON.stringify(value)` under the key you give it. A `useSmartState` without `ttl` or `version` reads and writes the same JSON under the same key.

- **`undefined` is the exception.** `useLocalStorage` stores it as the text `undefined`, which is not JSON. `useSmartState` cannot read that entry: it reports it to `onError`, uses the initial value, and the next write replaces it. When you set `undefined`, `useSmartState` removes the entry instead.
- **With a custom `serializer` and `deserializer`**, pass the same two functions, as below, and the stored strings stay readable.
- **When you add `ttl` or `version`**, new writes go into an envelope, `{"__vss":1,"value":"…"}`. Values stored before are still read: an entry without an envelope has no expiry until the next write, and reaches `migrate` as version `0`. Going back to `useLocalStorage` after that is not free: it would return the envelope object as the value.

## The call

```tsx
// before
import { useLocalStorage } from 'usehooks-ts'

const [cart, setCart, removeCart] = useLocalStorage<Item[]>('cart', [])
```

```tsx
// after
import { useSmartState } from '@smart-state/react'

const [cart, setCart, { clear }] = useSmartState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: true,
})
```

| `useLocalStorage` | `useSmartState` |
| --- | --- |
| `(key, initialValue, options)` | `(initialValue, { persist: true, storageKey: key, … })` |
| `initialValue` as a function | the same |
| `removeValue()` | `clear()` |
| `serializer`, `deserializer` | `serializer: { write, read }` |
| `initializeWithValue: false` | not needed: remove it |
| follows other tabs, always | `syncTabs: true` |
| `useReadLocalStorage(key)` | `useSmartSelector(key, (value) => value)` |

With a custom format:

```tsx
useSmartState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    write: (value) => JSON.stringify([...value]), // your serializer
    read: (raw) => new Set(JSON.parse(raw)), // your deserializer
  },
})
```

## What behaves differently

- **Server rendering.** `useLocalStorage` reads storage in the first render unless you pass `initializeWithValue: false`. `useSmartState` renders the initial value while hydrating and switches right after, with no option.
- **Components on one key share one state.** The first initial value wins while the key is in use. `useLocalStorage` keeps one state per component and passes changes along with an event.
- **While both are in use** on one key in one page, they do not see each other's writes. Move every use of a key in one change. In other tabs they do, through the `storage` event.
- **`useSmartSelector` returns `undefined`** for a key no state on the page has used yet, where `useReadLocalStorage` reads storage and returns `null` for a missing entry. Declare the key once with [`declareSmartState`](/docs/outside-react#declare-a-key-before-using-it) if no component owns it.

## Several keys at once

To keep call sites unchanged, write the old signature on top of the new hook and replace the import:

```tsx title=useLocalStorage.ts
import { useSmartState } from '@smart-state/react'

export function useLocalStorage<T>(key: string, initialValue: T | (() => T)) {
  const [value, setValue, { clear }] = useSmartState<T>(initialValue, {
    persist: true,
    storageKey: key,
    syncTabs: true,
  })
  return [value, setValue, clear] as const
}
```
