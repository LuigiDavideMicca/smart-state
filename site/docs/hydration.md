---
title: Hydration status
description: "hydrated(), onHydrated() and rehydrate(), and useSmartHydrated in React: know when the stored value arrived."
group: Features
order: 110
---

A persisted state reads its stored value once, and that read can take time: an async storage, an async schema or migration, or a page hydrating server HTML, which shows the server's value first. Every state can tell you whether the read has happened.

## The controls

Every binding's controls carry three functions:

| | |
| --- | --- |
| `hydrated()` | `true` once the stored value has been read (or the read failed). `false` on the server, while a page hydrates and until an async storage answers. `true` from the start without persistence. |
| `onHydrated(listener)` | Called each time a read ends, the first one included; called at once if one has already ended. Returns a function that removes the listener. |
| `rehydrate()` | Reads storage again and resolves once the value is applied. |

```ts check
import { createSmartState } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'

const cart = createSmartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })

cart.onHydrated(() => {
  console.log('the cart from IndexedDB:', cart.get())
})
export default cart
```

## React

`useSmartHydrated(storageKey)` re-renders when the key has hydrated:

```tsx
import { useSmartHydrated, useSmartState } from '@smart-state/react'
import { indexedDBStorage } from '@smart-state/core/idb'

function Cart() {
  const [items] = useSmartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
  if (!useSmartHydrated('cart')) return <p>Loading your cart…</p>
  return <p>{items.length} items</p>
}
```

## Server rendering

On the server a state never reads storage, so `hydrated()` is `false` there, and stays `false` during hydration while the page shows what the server rendered. Each binding switches to the stored value right after hydration, without a mismatch. See [cookies and SSR](/docs/cookies-and-ssr) for rendering the stored value from the first byte.
