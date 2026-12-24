---
title: Hydration status
description: "Know when the stored value has arrived, from the controls or by key, in every framework."
group: Features
order: 110
---

A persisted state reads its stored value once, and that read can take time: an async storage, an async schema or migration, or a page hydrating server HTML, which shows the server's value first. Every state can tell you whether the read has happened.

## The controls

Every binding's controls carry these functions:

| | |
| --- | --- |
| `hydrated()` | `true` once the stored value has been read (or the read failed). `false` on the server, while a page hydrates and until an async storage answers. `true` from the start without persistence. |
| `onHydrated(listener)` | Called each time a read ends, the first one included; called at once if one has already ended. Returns a function that removes the listener. |
| `whenHydrated()` | A promise that resolves with the first read. It never resolves on the server, where nothing is read. |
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

In Vue, Nuxt, Solid and Svelte, `hydrated()` is reactive: read it in a template or an effect, and it updates.

## By key

Each package also has a function that follows a key, for a component that shows a state it does not hold:

```tsx fw=react
import { useSmartHydrated, useSmartState } from '@smart-state/react'
import { indexedDBStorage } from '@smart-state/core/idb'

function Cart() {
  const [items] = useSmartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
  if (!useSmartHydrated('cart')) return <p>Loading your cart…</p>
  return <p>{items.length} items</p>
}
```

```vue fw=vue
<script setup lang="ts">
import { useSmartHydrated, useState } from '@smart-state/vue'
import { indexedDBStorage } from '@smart-state/core/idb'

const [items] = useState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
const ready = useSmartHydrated('cart') // a read-only ref
</script>

<template>
  <p>{{ ready ? `${items.length} items` : 'Loading your cart…' }}</p>
</template>
```

```vue fw=nuxt
<script setup lang="ts">
import { indexedDBStorage } from '@smart-state/core/idb'

const [items] = useSmartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
const ready = useSmartHydrated('cart') // auto-imported
</script>

<template>
  <p>{{ ready ? `${items.length} items` : 'Loading your cart…' }}</p>
</template>
```

```tsx fw=solid
import { createSmartHydrated, createSmartState } from '@smart-state/solid'
import { indexedDBStorage } from '@smart-state/core/idb'

function Cart() {
  const [items] = createSmartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
  const ready = createSmartHydrated('cart')
  return <p>{ready() ? `${items().length} items` : 'Loading your cart…'}</p>
}
```

```svelte fw=svelte
<script lang="ts">
  import { smartHydrated, smartState } from '@smart-state/svelte'
  import { indexedDBStorage } from '@smart-state/core/idb'

  const items = smartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
  const ready = smartHydrated('cart')
</script>

<p>{ready.current ? `${items.current.length} items` : 'Loading your cart…'}</p>
```

```ts fw=vanilla
import { createSmartState } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'

const items = createSmartState<string[]>([], { persist: true, storageKey: 'cart', storage: indexedDBStorage() })
await items.whenHydrated()
label.textContent = `${items.get().length} items`
```

## Server rendering

On the server a state never reads storage, so `hydrated()` is `false` there, and stays `false` during hydration while the page shows what the server rendered. Each binding switches to the stored value right after hydration, without a mismatch. See [cookies and SSR](/docs/cookies-and-ssr) for rendering the stored value from the first byte.
