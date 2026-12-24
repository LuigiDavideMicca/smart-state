---
title: Getting started
description: Install @smart-state/vue, write your first useState, make it remember, and share it between components without a store.
group: Start
order: 10
---

`@smart-state/vue` is one composable, `useState`, shaped like React's: it returns the state and a setter. The state is a real Vue `Ref`, and the options turn it into what apps end up writing by hand around `localStorage`: persistence, cross-tab sync, expiry, versioned migrations, validation, debounced writes, a cookie the server can read, and a storage key that can change. No dependencies besides its own engine. For a value that only needs to persist, there is a [lite entry](https://smart-state.luigimicca.com/docs/lite) on an engine about a third smaller.

## Install

```bash
npm install @smart-state/vue
# or: pnpm add / bun add / yarn add
```

Vue `>= 3.3` is the only peer dependency. The engine, `@smart-state/core`, is installed with it.

## Your first state

```ts
import { useState } from '@smart-state/vue'

const [counter, setCounter] = useState(0)

setCounter(5)
setCounter((current) => current + 1) // an updater, as in React
```

`counter` is a plain Vue `Ref`. Read it in templates and computeds, watch it, bind it with `v-model`, or assign `counter.value` directly. The setter is there for the updater form, and for code that reads better as a function call.

```vue title=Greeting.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [name] = useState('')
</script>

<template>
  <input v-model="name" />
  <p>Hello, {{ name || 'stranger' }}</p>
</template>
```

Without options it is a `ref` and nothing more. As with React's `useState`, a function passed as the initial value is called once, for its result. `shallow: true` gives you a `shallowRef` instead of a deep `ref`.

## What it returns

A tuple of three:

```ts
const [state, setState, { reset, clear, flush }] = useState(initial, options)
```

| | What it does |
| --- | --- |
| `state` | A `Ref` with the current value. Assigning it is a change like any other. |
| `setState(next)` | A value, or an updater `(current) => next`. An updater that edits the current object or array in place and returns it still counts: the result is copied, so the edit is seen and persisted. |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Removes the persisted entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/debounce-and-flush) value now; does nothing when none is pending. |

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload:

```ts
const [theme, setTheme] = useState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true
})
```

That one call restores the value on load, writes it on every change, and keeps the other open tabs in step. `persist` needs a `storageKey`: with an empty one nothing is stored, and the console tells you so.

## Share it between components

Any other `useState` in the tab persisting under `'theme'` holds the same value, and sees every change at once. There is no store to define, nothing to `provide` or `inject`:

```vue title=ThemeToggle.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [theme, setTheme] = useState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme'
})
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">{{ theme }}</button>
</template>
```

```vue title=AppHeader.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [theme] = useState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme' })
</script>

<template>
  <header :data-theme="theme">…</header>
</template>
```

The first initial value wins while the key is in use, and it is what `reset()` and `clear()` go back to. To reuse the call, wrap it in a composable of your own, as you would any other.

## The Options API

Components that do not use `setup` can call it as `this.$useSmartState(...)` once the plugin is installed. See [the Options API plugin](/docs/options-api).

## Where to go next

- [Persistence and storage](/docs/persistence): keys, `localStorage` and `sessionStorage`, custom backends, serializers, nested edits.
- [A key that changes](/docs/reactive-key): state per user, per document, per route.
- [TTL and expiry](/docs/ttl): values that let go on their own.
- [Validation and migrations](/docs/validation-and-migrations): storage is untrusted input.
- [Cookies, SSR and Nuxt](/docs/cookies-and-ssr): server rendering without a mismatch, and the stored value from the first byte.
- [Outside components](/docs/outside-components): router guards, API clients, Pinia.
- [Examples](/examples): complete files to copy.
