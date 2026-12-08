`vue-smart-state` is one composable, `useState`, shaped like React's: it returns the state and a setter. The state is a plain Vue `Ref`, and the options grow it into what real apps end up writing by hand: persistence, cross-tab sync, expiry, versioned migrations, validation, debounced writes, a cookie the server can read, and a storage key that can change. Zero dependencies, about 3.8 kB min+gzip.

## Install

```bash
npm install vue-smart-state
# or: pnpm add / bun add / yarn add
```

It needs Vue `>= 3.2` as a peer dependency, and nothing else.

## Your first state

```ts
import { useState } from 'vue-smart-state'

const [counter, setCounter] = useState(0)

setCounter(5)
setCounter((current) => current + 1) // an updater, as in React
```

`counter` is a regular Vue `Ref`: read it in templates and computeds, watch it, bind it with `v-model`, or assign `counter.value` directly. The setter is there for the updater form, and for code that reads better with a function call.

```vue
<script setup lang="ts">
import { useState } from 'vue-smart-state'

const [name] = useState('')
</script>

<template>
  <input v-model="name" />
  <p>Hello, {{ name || 'stranger' }}</p>
</template>
```

Without options it is a `ref` and nothing more. Two differences from React's `useState` are worth knowing: there is no lazy initializer (a function passed as the initial value is the value), and `shallow: true` makes the state a `shallowRef` instead of a deep `ref`.

## What it returns

A three-element tuple:

```ts
const [state, setState, { reset, clear, flush }] = useState(initial, options)
```

| | What it does |
| --- | --- |
| `state` | A `Ref` holding the current value. |
| `setState(next)` | A value, or an updater `(current) => next`. An updater that edits the current object or array in place and returns it still counts as a change: it is copied, so the edit is seen and persisted. |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Removes the persisted entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/debounce-and-flush) value to storage right now; a no-op without one. |

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload:

```ts
const [theme, setTheme] = useState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true
})
```

That one call restores the value on load, writes it on every change, and keeps the other open tabs in step. Any other `useState` in the tab that persists under `'theme'` sees the same value at once: there is no store to create and nothing to provide.

`persist` needs a `storageKey`. Without one, nothing is stored, and the browser console says so.

## In the Options API

Components that do not use `setup` can call it as `this.$useSmartState(...)` once the plugin is installed. See [the Options API plugin](/docs/options-api).

## Where to go next

- [Persistence and storage](/docs/persistence): keys, `localStorage` and `sessionStorage`, custom backends, serializers, defaults for new fields.
- [TTL and expiry](/docs/ttl): values that expire on their own.
- [Validation and migrations](/docs/validation-and-migrations): treat storage as untrusted input.
- [Cookies, SSR and Nuxt](/docs/cookies-and-ssr): render the stored value from the first byte.
- [A key that changes](/docs/reactive-key): state per user or per document.
- [API reference](/docs/api): every export and every option.
