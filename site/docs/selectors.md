---
title: Slices and selectors
description: Follow a slice of a keyed state and update only when it changes.
group: Features
order: 90
---

Something that shows one field of a large keyed state should not update when another field changes. Each framework has its own way to follow a slice; React gets a dedicated hook, the others use their own derivations.

```tsx fw=react
import { useSmartSelector } from '@smart-state/react'

// re-renders only when the count changes
const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

```ts fw=vue
import { computed } from 'vue'

const [cart] = useState<Cart>(emptyCart, { persist: true, storageKey: 'cart' })
// a computed only triggers what reads it when its result changes
const itemCount = computed(() => cart.value.items.length)
```

```tsx fw=solid
import { createMemo } from 'solid-js'

const [cart] = createSmartState<Cart>(emptyCart, { persist: true, storageKey: 'cart' })
// a memo only notifies when its result changes
const itemCount = createMemo(() => cart().items.length)
```

```ts fw=svelte
const cart = smartState<Cart>(emptyCart, { persist: true, storageKey: 'cart' })
// in a component: a derived value updates only what reads it
const itemCount = $derived(cart.current.items.length)
```

```ts fw=vanilla
import { subscribeSmartState } from '@smart-state/core'

let last: number | undefined
subscribeSmartState<Cart>('cart', (cart) => {
  const count = cart?.items.length ?? 0
  if (count === last) return
  last = count
  badge.textContent = String(count)
})
```

## `useSmartSelector` (React)

```ts
useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
```

The component re-renders only when the selected value changes, compared with `Object.is` by default. Pass `isEqual` when the selector builds a new object or array on every call, so that an equal result does not count as a change:

```tsx
const ids = useSmartSelector<Cart, string[]>(
  'cart',
  (cart) => cart?.items.map((item) => item.id) ?? [],
  (a, b) => a.length === b.length && a.every((id, i) => id === b[i])
)
```

With [typed keys](/docs/typescript) the generics go away: `useSmartSelector('cart', (cart) => …)` knows what `cart` is.

Inline selectors and `isEqual` functions are fine: the latest ones are used on every render, so a selector that closes over props stays correct.

### Before the owner mounts

A selector may mount before the component that owns the key. It sees `undefined` until a `useSmartState` (or any other user of the key in the engine) arrives, then updates. That is why the selector takes `T | undefined`.

### On the server

On the server and while hydrating, a selector renders `selector(undefined)`, the same on both sides, so there is no mismatch, and switches to the stored value right after hydration. Where a value must render on the server, read it with `useSmartState` (and, for a value the server can know, the [cookie recipe](/docs/cookies-and-ssr)).
