---
title: Getting started
description: Install the package for your framework, write a first state, and make it remember.
group: Start
order: 10
---

smart-state is state that remembers. It starts out as your framework's own state (a `useState`, a ref, a signal, a rune) and grows the things real apps end up writing by hand: persistence, state shared by key, cross-tab sync, expiry, migrations, validation, debounced writes, and a cookie the server can read. No provider, no store to wire, zero dependencies. For the simplest states there is a [lite entry](/docs/lite) on an engine about a third smaller.

Every package is a thin binding over one engine, `@smart-state/core`, and writes one storage format: whichever framework wrote a value, any other reads it.

## Install

Pick the package for your framework. Each one brings `@smart-state/core` along.

```bash fw=react
npm install @smart-state/react
# React 18+, Next.js App Router included
```

```bash fw=vue
npm install @smart-state/vue
# Vue 3.3+
```

```bash fw=nuxt
npm install @smart-state/nuxt
# Nuxt 3.15+ and 4: then add '@smart-state/nuxt' to modules in nuxt.config
```

```bash fw=solid
npm install @smart-state/solid
# solid-js 1.8+ and 2
```

```bash fw=svelte
npm install @smart-state/svelte
# Svelte 5.7+
```

```bash fw=vanilla
npm install @smart-state/core
# no framework at all
```

pnpm, yarn and bun work the same. The packages are plain ESM (and CJS where the ecosystem expects it), with types included.

## Your first state

Without options it is your framework's own local state, nothing more.

```tsx fw=react title=Counter.tsx
import { useSmartState } from '@smart-state/react'

function Counter() {
  const [count, setCount] = useSmartState(0)
  return <button onClick={() => setCount((c) => c + 1)}>{count}</button>
}
```

```vue fw=vue title=Counter.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [count, setCount] = useState(0)
</script>

<template>
  <button @click="count++">{{ count }}</button>
</template>
```

```vue fw=nuxt title=Counter.vue
<script setup lang="ts">
// useSmartState is auto-imported by the module
const [count] = useSmartState(0)
</script>

<template>
  <button @click="count++">{{ count }}</button>
</template>
```

```tsx fw=solid title=Counter.tsx
import { createSmartState } from '@smart-state/solid'

function Counter() {
  const [count, setCount] = createSmartState(0)
  return <button onClick={() => setCount((c) => c + 1)}>{count()}</button>
}
```

```svelte fw=svelte title=Counter.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const count = smartState(0)
</script>

<button onclick={() => count.current++}>{count.current}</button>
```

```ts fw=vanilla title=counter.ts
import { createSmartState } from '@smart-state/core'

const count = createSmartState(0)
count.subscribe((n) => (button.textContent = String(n)))
button.onclick = () => count.set((n) => n + 1)
```

## What you get back

Every binding gives you the value, a setter that takes a value or an updater `(current) => next`, and a set of controls. These three are the ones you will use most:

| | What it does |
| --- | --- |
| `reset()` | Back to the initial value (persisted too, when persistence is on). |
| `clear()` | Removes the persisted entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/debounce-and-flush) value to storage right now; a no-op without one. |

The others say whether the stored value has arrived (`hydrated()`, `onHydrated()`, `whenHydrated()`, `rehydrate()`: see [hydration](/docs/hydration)), and whether what you set is being kept (`persistent()`: see [persistence](/docs/persistence#when-storage-may-be-missing)).

How the value comes back is your framework's way:

| Package | Call | Returns |
| --- | --- | --- |
| `@smart-state/react` | `useSmartState(initial, options)` | `[value, setValue, controls]` |
| `@smart-state/vue` | `useState(initial, options)` | `[ref, setValue, controls]` |
| `@smart-state/nuxt` | `useSmartState(initial, options)` | the same as Vue, SSR-aware |
| `@smart-state/solid` | `createSmartState(initial, options)` | `[accessor, setValue, controls]`, with `destroy` among the controls |
| `@smart-state/svelte` | `smartState(initial, options)` | an object: `.current`, `set`, `update`, `subscribe` and the controls |
| `@smart-state/core` | `createSmartState(initial, options)` | an object: `get`, `set`, `subscribe`, `select`, `destroy` and the controls |

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload. The options are the same in every framework:

```tsx fw=react
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})
```

```ts fw=vue
const [theme, setTheme] = useState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})
```

```ts fw=nuxt
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage(), // the server renders the stored theme
})
```

```tsx fw=solid
const [theme, setTheme] = createSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})
```

```ts fw=svelte
const theme = smartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})
```

```ts fw=vanilla
const theme = createSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})
```

That one call restores the value on load, writes it on change, keeps other tabs in step, and gives **everything using `storageKey: 'theme'` the same value at once**: other components, other islands, even [another framework on the same page](/docs/one-memory). No provider.

In the React, Solid, Svelte and vanilla packages, `persist: true` *requires* `storageKey`, and the persistence options (`ttl`, `syncTabs`, `serializer`, `version`…) only exist next to `persist`: using them without it is a type error. See [TypeScript](/docs/typescript).

## Where to go next

- [Persistence and storage](/docs/persistence): keys, `localStorage` and `sessionStorage`, custom backends, serializers.
- [One memory, every framework](/docs/one-memory): the format, and frameworks sharing a key.
- [TTL](/docs/ttl): values that expire on their own.
- [Validation and migrations](/docs/validation-and-migrations): treat storage as untrusted input.
- [Cookies and SSR](/docs/cookies-and-ssr): render the stored value from the first byte.
- [The lite entries](/docs/lite): the same API on an engine about a third smaller.
- [API reference](/docs/api): every package, every export, every option.
