`nuxt-smart-state` is a Nuxt module for [vue-smart-state](https://vue-smart-state.luigimicca.com). It auto-imports one composable, `useSmartState`, which starts out as a plain ref and adds what real apps otherwise write by hand: persistence, a cookie the server can read, a value that travels in the Nuxt payload, cross-tab sync, expiry, versioned migrations, schema validation and debounced writes. No configuration is needed.

## Install

```bash
npm install nuxt-smart-state
# or: pnpm add / bun add / yarn add
```

Then add it to the modules of your app:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-smart-state']
})
```

It works with Nuxt 3.15 and later and with Nuxt 4, on Nitro 2 and Nitro 3. Its runtime dependencies are `vue-smart-state` 0.4 and `@nuxt/kit`; it does not depend on `h3`; it uses the request event Nuxt hands it.

## Your first state

`useSmartState` is auto-imported in components, composables, plugins and pages, so there is no import line:

```vue
<script setup lang="ts">
const [count, setCount] = useSmartState(0)
</script>

<template>
  <button @click="setCount((c) => c + 1)">{{ count }}</button>
</template>
```

`count` is a Vue `Ref`: use it in templates and computeds as usual, or assign `count.value` directly. `setCount` takes a value or an updater `(current) => next`, as React's `useState` does.

## What it returns

A three-element tuple:

```ts
const [state, setState, { reset, clear, flush }] = useSmartState(initial, options)
```

| | What it does |
| --- | --- |
| `state` | A `Ref` holding the current value. |
| `setState(next)` | Takes a value or an updater `(current) => next`. |
| `reset()` | Restores the **initial value** you passed, and persists it. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/options#time) value now. |

A value that expires (`ttl`) or is removed in another tab also goes back to the initial value, never to the value the server sent.

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload:

```vue
<script setup lang="ts">
const [prefs, setPrefs] = useSmartState({ compact: false, perPage: 20 }, {
  persist: true,
  storageKey: 'prefs',
  syncTabs: 'broadcast'
})
</script>
```

That stores the value in `localStorage`, restores it on load and keeps every open tab in step. Every component that calls `useSmartState` with `storageKey: 'prefs'` gets the same state, on the server and in the browser, the way Nuxt's own `useState` shares one state per key.

The server cannot see `localStorage`, though: on a server-rendered page it renders the initial value, and the stored one arrives right after the page mounts. For a value the server should render from the first byte, such as a theme, store it in a cookie with [`useCookieStorage()`](/docs/cookies). That is [the no-flash theme](/docs/no-flash-theme).

## Where to go next

- [Module options](/docs/module-options): defaults for the whole app in `nuxt.config`.
- [The no-flash theme](/docs/no-flash-theme): the recipe the module exists for.
- [Payload and hydration](/docs/payload-and-hydration): what the server sends, and which value wins.
- [Options](/docs/options): everything a call can take.
- [API reference](/docs/api): every auto-import.
