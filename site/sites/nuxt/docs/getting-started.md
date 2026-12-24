---
title: Getting started
description: Add the module, write your first state, and make it remember, with no import line.
group: Start
order: 10
---

`@smart-state/nuxt` is a Nuxt module. It auto-imports one composable, `useSmartState`, which starts out as a plain ref and adds what apps otherwise write by hand: persistence, a cookie the server reads from the request, a value that travels in the Nuxt payload, cross-tab sync, expiry, versioned migrations, schema validation and debounced writes. It needs no configuration.

## Install

```bash
npm install @smart-state/nuxt
# or: pnpm add / bun add / yarn add
```

Then add it to the modules of your app:

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
})
```

It works with Nuxt 3.15 and later and with Nuxt 4, on Nitro 2 and Nitro 3. It brings in `@smart-state/vue` and its engine, `@smart-state/core`, plus `@nuxt/kit`, and nothing else: it has no `h3` dependency of its own and uses the request event Nuxt hands it.

## Your first state

`useSmartState` is auto-imported in components, pages, layouts, composables and plugins, so there is no import line:

```vue title=app/components/Counter.vue
<script setup lang="ts">
const [count, setCount] = useSmartState(0)
</script>

<template>
  <button @click="setCount((c) => c + 1)">{{ count }}</button>
</template>
```

`count` is a Vue `Ref`. Use it in templates and computeds as usual, bind it with `v-model`, or assign `count.value` directly. `setCount` takes a value or an updater `(current) => next`.

## What it returns

A three-element tuple:

```ts
const [state, setState, { reset, clear, flush }] = useSmartState(initial, options) // and a few more controls
```

| | What it does |
| --- | --- |
| `state` | A `Ref` holding the current value. |
| `setState(next)` | Takes a value or an updater `(current) => next`. |
| `reset()` | Goes back to the **initial value** you passed, and persists it. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/options#time) value now. |
| `hydrated()`, `persistent()`… | Whether the stored value has arrived, and whether what you set is being kept: see [the controls](/docs/api#the-controls). |

A value that expires (`ttl`) or is removed in another tab also goes back to the initial value, never to the value the server sent.

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload:

```vue title=app/components/Prefs.vue
<script setup lang="ts">
const [prefs] = useSmartState({ compact: false, perPage: 20 }, {
  persist: true,
  storageKey: 'prefs',
  syncTabs: 'broadcast',
  deepWatch: true, // v-model edits the object in place
})
</script>

<template>
  <label><input v-model="prefs.compact" type="checkbox" /> Compact</label>
</template>
```

That keeps the value in `localStorage`, restores it on load and keeps every open tab in step. Every component that calls `useSmartState` with `storageKey: 'prefs'` gets the same state, on the server and in the browser, the way Nuxt's own `useState` shares one state per key.

`deepWatch` is there because `v-model` on `prefs.compact` changes the object in place. Without it, replace the object instead: `prefs.value = { ...prefs.value, compact: true }`.

## Render it on the server

The server cannot see `localStorage`. On a server-rendered page it renders the initial value, and the stored one replaces it right after the page mounts, without a hydration mismatch. That is fine for a draft or a filter. For a value the first paint depends on, such as a theme, keep it in a cookie with [`useCookieStorage()`](/docs/cookies):

```vue
<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage(),
})
</script>
```

The server reads the cookie from the request, renders the stored theme, and the page hydrates straight into it. That is [the no-flash theme](/docs/no-flash-theme).

## Coming from nuxt-smart-state

`nuxt-smart-state` is this module under its old name. Its last release re-exports `@smart-state/nuxt`, so nothing breaks; moving takes two lines. See [the migration guide](/migrate).

## Where to go next

- [Module options](/docs/module-options): defaults for the whole app in `nuxt.config`.
- [The no-flash theme](/docs/no-flash-theme): the recipe the module exists for.
- [Payload and hydration](/docs/payload-and-hydration): what the server sends, and which value wins.
- [Options](/docs/options): everything a call can take.
- [Examples](/examples): complete recipes to copy.
