---
title: Migrating from vue-smart-state
description: "vue-smart-state is now @smart-state/vue: same API, same options, same stored data. Two lines to move, and what changed in 0.5."
h1: From vue-smart-state to
h1em: "@smart-state/vue."
---

`vue-smart-state` is now `@smart-state/vue`. Same composable, same options, same stored data: the package changed its name when it joined the smart-state family, a set of packages for React, Vue, Nuxt, Solid and Svelte that share one engine, `@smart-state/core`, and one storage format.

## Nothing breaks if you wait

`vue-smart-state` 0.5.0 is the last release under the old name. It re-exports `@smart-state/vue`, so an app that only bumps its version keeps working, with no warning printed. It will get no further releases: new features and fixes land in `@smart-state/vue`. Move when it suits you; it takes two lines.

## Two lines

```bash
npm uninstall vue-smart-state
npm install @smart-state/vue
```

```diff
- import { useState, cookieStorage, readSmartCookie, SmartStatePlugin } from 'vue-smart-state'
+ import { useState, cookieStorage, readSmartCookie, SmartStatePlugin } from '@smart-state/vue'
```

A search and replace of `'vue-smart-state'` with `'@smart-state/vue'` across the project covers it. Type imports move the same way:

```diff
- import type { UseStateOptions, StorageLike } from 'vue-smart-state'
+ import type { UseStateOptions, StorageLike } from '@smart-state/vue'
```

## What stays the same

- `useState`, its tuple and its controls: `reset`, `clear`, `flush`.
- Every option, with the same defaults: the reactive `storageKey`, `shallow`, `deepWatch`, `hydrate`, `writeDebounce`, `ttl`, `version` and `migrate`, `schema` and `parse`, `mergeDefaults`, `syncTabs`, `storage`, `onError`.
- `SmartStatePlugin` and `this.$useSmartState` in the Options API.
- `cookieStorage()` and its options, and `readSmartCookie`.
- **Your users' data.** The stored bytes, the keys and the `BroadcastChannel` names (`vss:<key>`, `vss:session:<key>`) are exactly those of 0.4. Values saved by `vue-smart-state` read the same in `@smart-state/vue`, and the other way round: nothing to migrate in storage, and tabs on the old and the new version still sync during a rollout.

## What is different

- **Log messages start with `[smart-state]`**, where they said `[vue-smart-state]`. If you filter the console or your error reporting on the old prefix, update the filter.
- **Two error messages are shorter.** The errors passed to `onError` for a value from a newer version and for an async schema no longer end in `— keeping the initial value`; they now read the same in every package (`stored version 3 of key "settings" is newer than version 2`). If you match on the full text, match on the start.
- **Typed keys.** `SmartStateRegistry` is new: declare your keys once, and `readSmartCookie` reads them typed. See [typed keys](/docs/typescript#typed-keys).
- **Other frameworks on the same page.** A Vue `useState` now follows the engine's stores on the same key, in the same tab and at once: a React or Svelte widget, or plain code using `@smart-state/core`, sees what your Vue components write, and the other way round. See [outside components](/docs/outside-components#with-other-frameworks-and-plain-scripts).

## Nuxt

If your Nuxt app used `vue-smart-state` directly, change the import as above. If it used `nuxt-smart-state`, the module is now `@smart-state/nuxt`: its own steps are on [the Nuxt site](https://nuxt-smart-state.luigimicca.com).

## Every package

Coming from `smart-state` for React too, or moving a page between frameworks? The family's migration guide covers every package: [smart-state.luigimicca.com/migrate](https://smart-state.luigimicca.com/migrate). What changed release by release is in the [changelog](/changelog).
