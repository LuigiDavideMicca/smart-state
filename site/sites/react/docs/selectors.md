---
title: Selectors
description: "useSmartSelector: subscribe to a slice of a keyed state and re-render only when it changes."
group: Guides
order: 90
---

A component that shows one field of a large keyed state should not re-render when another field changes. `useSmartSelector` subscribes to a slice:

```tsx
import { useSmartSelector } from '@smart-state/react'

function CartBadge() {
  const count = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
  return <span className="badge">{count}</span>
}
```

The component re-renders only when the selected value changes, compared with `Object.is` by default. It is the same idea as a selector in Redux or Zustand, on a key instead of a store.

## Signature

```ts
useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): S
```

Pass `shallowEqual` when the selector builds a new object or array on every call, so that an equal result is not counted as a change. Any `(a, b) => boolean` works too:

```tsx
const ids = useSmartSelector<Cart, string[]>(
  'cart',
  (cart) => cart?.items.map((item) => item.id) ?? [],
  shallowEqual,
)
```

`from` says which storage is meant when one key is used in two: `{ storageType: 'session' }` or `{ storage }`.

With [typed keys](/docs/typescript#typed-keys) the generics go away: `useSmartSelector('cart', (cart) => …)` knows what `cart` is.

## Inline is fine

No `useCallback` needed. Inline selectors and `isEqual` functions are fine: the latest ones are used on every render, so a selector that closes over props or state stays correct.

```tsx
function ItemQuantity({ id }: { id: string }) {
  const qty = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.find((i) => i.id === id)?.qty ?? 0)
  return <>{qty}</>
}
```

## Before the owner mounts

A selector reads a key that a `useSmartState` owns: that is where the key's initial value and options come from. A selector may mount before its owner: it sees `undefined` until the owning `useSmartState` mounts, then updates. That is why the selector takes `T | undefined`.

## On the server

On the server and while hydrating, a selector renders `selector(undefined)`, the same on both sides, so it never causes a hydration mismatch. It switches to the stored value right after hydration. Where a value must be in the server HTML, read it with `useSmartState` and a server-provided initial value: see the [Next.js](/docs/nextjs#the-no-flash-theme) page.

## Outside React

To listen without a component, use [`subscribeSmartState`](/docs/outside-react#listening).
