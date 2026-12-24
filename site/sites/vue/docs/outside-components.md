---
title: Outside components
description: useState in a module, a router guard, an API client, an effect scope or a Pinia setup store, and next to other frameworks.
group: Guides
order: 90
---

`useState` is not tied to a component. Called in a plain module it makes a state that lives for the session, which a router guard, an API client or a Pinia store can import like any other ref. This page covers those cases, and when to reach for the engine underneath.

## A state in a module

Call `useState` at the top of a module and export what it returns. Every importer gets the same ref:

```ts title=src/session.ts
import { useState } from '@smart-state/vue'

export const [token, setToken, tokenControls] = useState<string | null>(null, {
  persist: true,
  storageKey: 'auth-token',
  ttl: 60 * 60 * 1000, // an hour after the last write
  syncTabs: true
})
```

```ts title=src/router.ts
import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'
import { token } from './session'

export const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach((to) => {
  if (to.meta.private && !token.value) return { path: '/login', query: { next: to.fullPath } }
})
```

```ts title=src/api.ts
import { token, tokenControls } from './session'

export async function api(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (token.value) headers.set('Authorization', `Bearer ${token.value}`)
  const res = await fetch(path, { ...init, headers })
  if (res.status === 401) tokenControls.clear() // signed out here, and in every tab
  return res
}
```

Outside a component there is nothing to unmount, so the state's listeners, channel and timers stay for the session, on purpose. Components that call `useState` with the same key and storage share its value, as two components would.

On the server, a module is shared by every request: keep per-user state like this one out of modules in a server-rendered app. See [state per request](/docs/cookies-and-ssr#state-per-request).

## In an effect scope

For a state that should end before the page does, create it inside an `effectScope`. Stopping the scope flushes a pending write and removes its listeners, channel and timers, as an unmount would:

```ts
import { effectScope } from 'vue'
import { useState } from '@smart-state/vue'

const scope = effectScope()
const [wizard] = scope.run(() =>
  useState({ step: 1 }, { persist: true, storageKey: 'wizard', storageType: 'session' })
)!

// later, when the flow is over
scope.stop()
```

## Next to Pinia

Pinia is for shared app state with actions and devtools; `useState` is for a value that has to remember. They work together: a setup store can hold a persisted ref.

```ts title=src/stores/cart.ts
import { defineStore, skipHydrate } from 'pinia'
import { computed } from 'vue'
import { useState } from '@smart-state/vue'

interface Item { id: string; qty: number }

export const useCart = defineStore('cart', () => {
  const [items, setItems, { clear }] = useState<Item[]>([], {
    persist: true,
    storageKey: 'cart',
    syncTabs: 'broadcast'
  })

  const count = computed(() => items.value.reduce((n, i) => n + i.qty, 0))
  const add = (id: string) =>
    setItems((list) => {
      const found = list.find((i) => i.id === id)
      return found
        ? list.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i))
        : [...list, { id, qty: 1 }]
    })

  // the stored value belongs to the browser: Pinia must not hydrate it from the server
  return { items: skipHydrate(items), count, add, clear }
})
```

The setter writes a new array on every change, so no `deepWatch` is needed. `skipHydrate` matters in server-rendered apps only: without it, Pinia would assign the server's initial value to the ref while hydrating, and that assignment would be persisted over the stored cart. Already persisting whole stores with `pinia-plugin-persistedstate`? Keep it; reach for `useState` where a value needs a `ttl`, a `version` or validation.

## By key

A keyed state can be reached without its ref:

```ts
import { clearSmartState, getSmartState, setSmartState } from '@smart-state/vue'

setSmartState('theme', 'dark') // every useState on 'theme' updates
getSmartState('theme') // 'dark'
clearSmartState('auth-token') // entry removed, back to the initial value
```

`resetSmartState` and `subscribeSmartState` complete the set. They address a key a state has used on this page; before that, `getSmartState` returns `undefined` and the others do nothing. `declareSmartState(initial, options)` makes a key known without a state. On the server they always do nothing.

## With other frameworks and plain scripts

`useState` runs on the smart-state engine, `@smart-state/core`, and a key is one store on the page whatever uses it. Code with no framework, or a React or Svelte widget on the same page, can read and write what your Vue components hold:

```ts title=src/theme.ts
import { createSmartState, setSmartState } from '@smart-state/core'

// an engine store: also reachable by key, from anywhere
export const theme = createSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme'
})

const apply = (value: 'light' | 'dark') => (document.documentElement.dataset.theme = value)
apply(theme.get())
theme.subscribe(apply)

setSmartState('theme', 'dark') // a Vue useState on 'theme' updates too
```

`@smart-state/core` is already installed with `@smart-state/vue`; add it to your own `package.json` if you import it. The family site explains the engine and how the frameworks share it: [outside your components](https://smart-state.luigimicca.com/docs/outside-react) and [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).
