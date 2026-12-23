---
title: "@smart-state/vue"
description: useState with a reactive key, deepWatch, shallow and hydrate, SmartStatePlugin and cookies.
group: API
order: 240
---

```bash
npm install @smart-state/vue
```

Vue 3.2+. Formerly `vue-smart-state`.

## `useState`

```ts
function useState<T>(
  initialValue: T,
  options?: UseStateReactiveOptions<T>
): [Ref<UnwrapRef<T>>, SetState<T>, { reset(): void; clear(): void; flush(): void }]
```

A React-style tuple around a real Vue ref. Assign `state.value`, bind it with `v-model`, or call the setter with a value or an updater. Inside a component or an effect scope, listeners, channels and timers end with the scope; at module level, the state lives for the session.

```vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [prefs, setPrefs, { reset }] = useState({ compact: false, perPage: 20 }, {
  persist: true,
  storageKey: 'prefs',
  deepWatch: true, // persist in-place edits like prefs.compact = true
  syncTabs: 'broadcast',
})
</script>

<template>
  <label><input v-model="prefs.compact" type="checkbox" /> Compact</label>
  <button @click="reset">Reset</button>
</template>
```

## Options

The [shared options](/docs/api#options), and these, only in Vue:

| Option | Type | Default | |
| --- | --- | --- | --- |
| `storageKey` | `string \| Ref<string> \| ComputedRef<string> \| () => string` | `''` | A changing key: a pending write goes to the old key, and the state is read from the new one. |
| `shallow` | `boolean` | `false` | A `shallowRef` instead of a deep `ref`. |
| `deepWatch` | `boolean` | `false` | Persist nested, in-place edits too. |
| `hydrate` | `'auto' \| 'immediate' \| 'mounted'` | `'auto'` | When storage is read: after mount in a component hydrating server HTML (`'auto'`), always during setup (`'immediate'`), or always after mount (`'mounted'`). |

`persist` is a plain boolean, and the options are one flat object: a `persist` with an empty `storageKey` warns at runtime instead of failing to compile.

## A key that changes

```ts
const userId = ref('ada')
const [draft] = useState('', {
  persist: true,
  storageKey: () => `draft:${userId.value}`,
})
// userId.value = 'grace': the pending write of Ada's draft lands under her key,
// and the state now reads and writes Grace's
```

## Sharing a key

Instances using one key in a tab stay in step, each keeping its own initial value for `reset()` and `clear()`. They follow the engine's stores on the same key too: a Vue widget inside a React or Svelte page sees their writes in the same tick. See [One memory](/docs/one-memory).

## `useSmartSelector` and by key

```ts
function useSmartSelector<T, S>(storageKey: string | Ref<string> | (() => string), selector: (value: T | undefined) => S, isEqual?: (a: S, b: S) => boolean): Readonly<Ref<S>>
```

A slice of a keyed state that changes only when the slice does. `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState` and `subscribeSmartState` are exported too: see [by key](/docs/outside-react).

The controls (`useState`'s third element) carry `hydrated()`, `onHydrated()` and `rehydrate()`; `flush()` returns a promise.

## `SmartStatePlugin`

```ts
import { createApp } from 'vue'
import { SmartStatePlugin } from '@smart-state/vue'

createApp(App).use(SmartStatePlugin)
// this.$useSmartState(initial, options) in the Options API
```

## Cookies

`cookieStorage` and `readSmartCookie`: see [Cookies and SSR](/docs/cookies-and-ssr).

## Types

`UseStateOptions<T>`, `UseStateReactiveOptions<T>`, `UseStateReturn<T>`, `UseStateControls`, `SetState<T>`, `StorageKeySource`, `DecodeOptions<T>`, `CookieStorageOptions`, `Serializer<T>`, `StorageLike`, `StandardSchemaV1`, `StandardSchemaResult`, `SmartStateRegistry`.
