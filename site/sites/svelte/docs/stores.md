---
title: A Svelte store, too
description: "The store contract on every smartState: $store syntax, derived(), get() and Svelte 4 style code."
group: Guides
order: 90
---

Every `smartState` is also a Svelte store. It has `subscribe`, `set` and `update` with the contract's exact meaning, so the `$` prefix works on it, `svelte/store` helpers accept it, and code written for stores, your own or a library's, takes it as a `Writable`. You pick the style per line: `.current` and `$theme` read the same value.

## The store contract

| Member | Contract |
| --- | --- |
| `subscribe(run)` | Calls `run(value)` at once and on every change; returns the unsubscribe function. |
| `set(value)` | Sets the value. It also takes an updater, `set((t) => next)`, like the rest of the family. |
| `update(fn)` | Sets the value from the current one. |

TypeScript agrees: a `SmartState<T>` is assignable to `Readable<T>` and `Writable<T>` from `svelte/store`.

## The dollar prefix

In a component, `$theme` subscribes for the component's lifetime and reads the value; assigning `$theme` calls `set`:

```svelte title=ThemeToggle.svelte
<script lang="ts">
  import { theme } from '$lib/theme'
</script>

<button onclick={() => ($theme = $theme === 'dark' ? 'light' : 'dark')}>
  {$theme}
</button>
```

This works in runes mode and in legacy components alike. The store must be declared or imported at the top level of the component, as for any store.

## derived and get

The helpers from `svelte/store` take it like any other store:

```ts title=src/lib/cart.ts
import { derived, get } from 'svelte/store'
import { smartState } from '@smart-state/svelte'

export type Item = { id: string; name: string; price: number; qty: number }

export const cart = smartState<Item[]>([], { persist: true, storageKey: 'cart', syncTabs: true })

export const itemCount = derived(cart, ($cart) => $cart.reduce((n, item) => n + item.qty, 0))

export function checkoutPayload() {
  return { items: get(cart) } // the same as cart.current
}
```

A `derived` store subscribes to `cart` while it has subscribers itself, which keeps the cart alive and in sync with other tabs for that long. In runes code, `$derived(cart.current.length)` in a component does the same job with less.

## Svelte 4 style code

Code written before runes uses stores and `$` everywhere. A smart state slots into it with no wrapper:

```svelte title=CartBadge.svelte
<script>
  import { cart, itemCount } from '$lib/cart'

  function empty() {
    cart.set([])
  }
</script>

{#if $itemCount > 0}
  <button on:click={empty}>{$itemCount} items: empty the cart</button>
{/if}
```

The same goes for libraries whose API takes a store: hand them the smart state, and they read and write the persisted value. Svelte 5.7 or later is still required, since the package is built on `createSubscriber`. Coming from `svelte-persisted-store`? [The guide](https://smart-state.luigimicca.com/docs/from-svelte-persisted-store) maps its options.

## .current or the dollar prefix?

They are the same value, and you can mix them in one component.

- `.current` works everywhere: components, `.svelte.ts` modules, plain `.ts` files, class fields. It is the style of Svelte 5's own reactive classes, and the one this guide uses.
- `$theme` only works at the top level of a component, but reads well in templates and is what store-based code expects.

## Functions as values

One difference between the two styles: `set` treats a function as an updater, as the store contract and the rest of the family do, and so does `$theme = fn`, which calls `set`. Assigning `.current` stores whatever you give it, a function included. To persist a function, you would need a serializer anyway, but a non-persisted state that holds a callback should use `.current`.
