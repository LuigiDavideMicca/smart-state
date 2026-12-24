---
title: Slices and selectors
description: Follow a slice of a keyed state and update only when it changes.
group: Features
order: 90
---

Something that shows one field of a large keyed state should not update when another field changes. Every package has a selector that takes a key, so the component does not need the state itself, only the name of it.

```tsx fw=react
import { useSmartSelector } from '@smart-state/react'

// re-renders only when the count changes
const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

```ts fw=vue
import { useSmartSelector } from '@smart-state/vue'

// a read-only ref that changes only when the count does
const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

```ts fw=nuxt
// auto-imported: a read-only ref that changes only when the count does
const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

```tsx fw=solid
import { createSmartSelector } from '@smart-state/solid'

// an accessor that changes only when the count does
const itemCount = createSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

```ts fw=svelte
import { smartSelector } from '@smart-state/svelte'

// itemCount.current changes only when the count does; $itemCount works too
const itemCount = smartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

```ts fw=vanilla
import { createSmartState } from '@smart-state/core'

const cart = createSmartState<Cart>(emptyCart, { persist: true, storageKey: 'cart' })
// called only when the count changes; returns the function that stops it
cart.select(
  (cart) => cart.items.length,
  (count) => (badge.textContent = String(count))
)
```

Where a component already holds the state, your framework's own derivation does the same job: `computed` in Vue, `createMemo` in Solid, `$derived` in Svelte.

## The arguments

```ts
useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): S
```

`createSmartSelector` and `smartSelector` take the same arguments. In Vue, Nuxt and Solid the key may be reactive (a ref, a getter, an accessor), and in Svelte a getter.

The selected value counts as changed when `Object.is` says so. A selector that builds a new object or array on every call needs `shallowEqual`, which compares one level deep:

```tsx fw=react
import { shallowEqual, useSmartSelector } from '@smart-state/react'

const ids = useSmartSelector<Cart, string[]>('cart', (cart) => cart?.items.map((item) => item.id) ?? [], shallowEqual)
```

```ts fw=vue
import { shallowEqual, useSmartSelector } from '@smart-state/vue'

const ids = useSmartSelector<Cart, string[]>('cart', (cart) => cart?.items.map((item) => item.id) ?? [], shallowEqual)
```

```ts fw=nuxt
import { shallowEqual } from '@smart-state/vue'

const ids = useSmartSelector<Cart, string[]>('cart', (cart) => cart?.items.map((item) => item.id) ?? [], shallowEqual)
```

```tsx fw=solid
import { createSmartSelector, shallowEqual } from '@smart-state/solid'

const ids = createSmartSelector<Cart, string[]>('cart', (cart) => cart?.items.map((item) => item.id) ?? [], shallowEqual)
```

```ts fw=svelte
import { shallowEqual, smartSelector } from '@smart-state/svelte'

const ids = smartSelector<Cart, string[]>('cart', (cart) => cart?.items.map((item) => item.id) ?? [], shallowEqual)
```

```ts fw=vanilla
import { shallowEqual } from '@smart-state/core'

cart.select((cart) => cart.items.map((item) => item.id), render, shallowEqual)
```

It compares plain objects and arrays. A `Map`, a `Set` or a `Date` built by the selector always counts as changed.

With [typed keys](/docs/typescript) the generics go away: the selector knows what `cart` is.

In React, inline selectors and `isEqual` functions are fine: the latest ones are used on every render, so a selector that closes over props stays correct. `from` says which storage is meant when [one key is used in two](/docs/outside-react#one-key-in-two-storages).

### Before the owner mounts

A selector may mount before the component that owns the key. It sees `undefined` until a state on the key arrives, then updates. That is why the selector takes `T | undefined`.

### On the server

On the server and while hydrating, a selector renders `selector(undefined)`, the same on both sides, so there is no mismatch, and switches to the stored value right after hydration. Where a value must render on the server, read it from the state itself (and, for a value the server can know, the [cookie recipe](/docs/cookies-and-ssr)).
