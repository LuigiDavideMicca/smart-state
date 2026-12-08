A component that reads one field of a large keyed state should not re-render when another field changes. `useSmartSelector` subscribes to a slice:

```tsx
import { useSmartSelector } from 'smart-state'

const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

The component re-renders only when the selected value changes, compared with `Object.is` by default.

## Signature

```ts
useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
```

Pass `isEqual` when the selector builds a new object or array on every call, so that an equal result does not count as a change:

```tsx
const ids = useSmartSelector<Cart, string[]>(
  'cart',
  (cart) => cart?.items.map((item) => item.id) ?? [],
  (a, b) => a.length === b.length && a.every((id, i) => id === b[i])
)
```

With [typed keys](/docs/typescript) the generics go away: `useSmartSelector('cart', (cart) => …)` knows what `cart` is.

## Inline is fine

Inline selectors and `isEqual` functions are fine: the latest ones are used on every render, so a selector that closes over props stays correct.

## Before the owner mounts

A selector may mount before the component that owns the key. It sees `undefined` until the owning `useSmartState` mounts, then updates. That is why the selector takes `T | undefined`.

## On the server

On the server and while hydrating, a selector renders `selector(undefined)` — the same on both sides, so there is no mismatch — and switches to the stored value right after hydration. Where a value must render on the server, read it with `useSmartState` (and, for a value the server can know, the [cookie recipe](/docs/cookies-and-ssr)).

## Outside React

To listen without a component, use [`subscribeSmartState`](/docs/outside-react#listening).
