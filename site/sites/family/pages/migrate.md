---
title: Migrating to @smart-state/*
description: smart-state, vue-smart-state and nuxt-smart-state are now @smart-state/react, @smart-state/vue and @smart-state/nuxt. What to uninstall, what to install, and the lines that change.
h1: New names,
h1em: same state.
---

In 0.5.0 the three packages joined one family, one repository and one version, under the `@smart-state` scope, beside an engine of their own and two new frameworks:

| Before | Now |
| --- | --- |
| `smart-state` | `@smart-state/react` |
| `smart-state/server` | `@smart-state/react/server` |
| `vue-smart-state` | `@smart-state/vue` |
| `nuxt-smart-state` | `@smart-state/nuxt` |
| | `@smart-state/core`, `@smart-state/solid`, `@smart-state/svelte` (new) |

**Nothing breaks if you do nothing.** `smart-state`, `vue-smart-state` and `nuxt-smart-state` 0.5.0 are a last release of the old names that re-exports the new packages: same exports, same behaviour, no warning printed. They will not get new features, so move when it suits you. It takes two lines.

**Your users' data comes along.** The storage format, the keys and the channel names are the same bytes as in 0.4: nothing to migrate in storage.

## `smart-state`

```bash
npm uninstall smart-state
npm install @smart-state/react
```

```diff
- import { useSmartState, useSmartSelector, cookieStorage } from 'smart-state'
+ import { useSmartState, useSmartSelector, cookieStorage } from '@smart-state/react'

- import { readSmartCookie } from 'smart-state/server'
+ import { readSmartCookie } from '@smart-state/react/server'

- declare module 'smart-state' {
+ declare module '@smart-state/react' {
    interface SmartStateRegistry {
      theme: 'light' | 'dark'
    }
  }
```

A project-wide search and replace of `'smart-state` with `'@smart-state/react` covers all three, `/server` included.

## `vue-smart-state`

```bash
npm uninstall vue-smart-state
npm install @smart-state/vue
```

```diff
- import { useState, cookieStorage, readSmartCookie, SmartStatePlugin } from 'vue-smart-state'
+ import { useState, cookieStorage, readSmartCookie, SmartStatePlugin } from '@smart-state/vue'
```

`useState`, its options (reactive `storageKey`, `shallow`, `deepWatch`, `hydrate`) and the plugin's `$useSmartState` are unchanged.

## `nuxt-smart-state`

```bash
npm uninstall nuxt-smart-state
npm install @smart-state/nuxt
```

```diff
  export default defineNuxtConfig({
-   modules: ['nuxt-smart-state'],
+   modules: ['@smart-state/nuxt'],
    smartState: { /* unchanged */ },
  })
```

The `smartState` options, the auto-imported `useSmartState`, `useCookieStorage` and `cookieStorage`, and the `NUXT_PUBLIC_SMART_STATE_*` variables are unchanged. If your code imports from `vue-smart-state` too, move that to `@smart-state/vue`.

## What else changed in 0.5.0

Small things, all listed in the [changelog](/changelog):

- Log messages start with `[smart-state]` in every package (Vue's said `[vue-smart-state]`).
- The error passed to `onError` for a value from a newer version, or one a schema rejects, has the same wording in every package.
- In React, `cookieStorage()` called twice with the same options returns the same object, as it already did in Vue.
- A Vue `useState` and a React, Solid, Svelte or vanilla state on the same key, in the same tab, now follow each other at once.

## Adding a framework

Moving a page from one framework to another, or embedding a widget written in another one? Install that framework's package beside yours: they share one engine and one format, so the new code reads what the old code stored. See [One memory, every framework](/docs/one-memory).
