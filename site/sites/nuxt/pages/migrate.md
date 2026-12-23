---
title: Migrating from nuxt-smart-state
description: nuxt-smart-state is now @smart-state/nuxt. Swap the package and the modules entry; auto-imports, options and stored data stay the same.
h1: From nuxt-smart-state to
h1em: "@smart-state/nuxt."
---

`nuxt-smart-state` is now `@smart-state/nuxt`. It is the same module under the family's name: since 0.5.0 it lives in one repository with the React, Vue, Solid and Svelte packages, on one engine, `@smart-state/core`. For a Nuxt app the move is two lines, and your visitors' stored data needs nothing at all.

## Nothing breaks if you do nothing

`nuxt-smart-state` 0.5.0 is the last release of the old name. It re-exports `@smart-state/nuxt` and prints nothing, so `modules: ['nuxt-smart-state']` keeps working with the same auto-imports, the same `smartState` options and the same behaviour. It will get no further releases: fixes and features land in `@smart-state/nuxt`. Move when it suits you.

## Move in two steps

Swap the package:

```bash
npm uninstall nuxt-smart-state
npm install @smart-state/nuxt
```

Rename the module in `nuxt.config`:

```diff
 export default defineNuxtConfig({
-  modules: ['nuxt-smart-state'],
+  modules: ['@smart-state/nuxt'],
   smartState: { /* unchanged */ },
 })
```

That is the whole migration for most apps. Run `nuxi prepare` (or start the dev server) once, so the generated types follow the new name.

## Imports in your own code

Components never import the composables, so they need no change. Search the project for the old names in the few places that do import:

```diff
-import type { ModuleOptions } from 'nuxt-smart-state'
+import type { ModuleOptions } from '@smart-state/nuxt'

-import { readSmartCookie } from 'vue-smart-state'
+import { readSmartCookie } from '@smart-state/core'
```

- **`vue-smart-state`**, imported directly (in a server route, or for its plain `useState`), is now `@smart-state/vue`. For `readSmartCookie` in Nitro, `@smart-state/core` is the lighter choice: it has no Vue in it. Either is installed with the module; add the one you import to your `package.json`.
- **Typed keys**: a `SmartStateRegistry` augmentation goes on `'@smart-state/core'`. See [TypeScript](/docs/typescript#typed-keys).

## What stays the same

- **The auto-imports**: `useSmartState`, `useCookieStorage`, `cookieStorage`, and the types `UseSmartStateOptions`, `StorageLike`, `StandardSchemaV1`, `CookieStorageOptions`, `SetState` and `UseStateControls`.
- **The config**: the `smartState` key, its `defaults` and `cookie`, and the `NUXT_PUBLIC_SMART_STATE_*` variables.
- **Every option and every behaviour**: payload transfer, hydration, server writes, one state per key. Every test of `nuxt-smart-state` passes unchanged against `@smart-state/nuxt`.
- **The data.** Storage entries, cookies, the envelope, the payload keys and the `BroadcastChannel` names are the same bytes as in 0.4. A visitor who comes back after the deploy keeps their theme, their draft and their consent, and tabs still open on the old version keep syncing with the new one.
- **Nuxt and Nitro**: Nuxt 3.15+ and 4, Nitro 2 and 3.

## What you might notice

- **Log messages start with `[smart-state]`** instead of `[nuxt-smart-state]` or `[vue-smart-state]`. Update any log filter or test that matches on the prefix.
- **Two error messages read the same in every package now**: a value from a newer version reports `stored version 3 of key "k" is newer than version 2`, and a schema failure `schema validation failed for key "k": …`. You only notice if you match on them in `onError`.
- **Other frameworks on the page follow along.** A React, Solid, Svelte or vanilla state on the same key, in the same tab (an embedded widget, a micro-frontend), now sees the Nuxt state's writes at once, and the other way round. Before, only a `BroadcastChannel` joined them, and only across tabs.

## Checklist

1. `npm uninstall nuxt-smart-state` and `npm install @smart-state/nuxt`.
2. `modules: ['@smart-state/nuxt']` in `nuxt.config`.
3. Replace `'nuxt-smart-state'` and `'vue-smart-state'` in import lines.
4. Update any match on `[nuxt-smart-state]` or `[vue-smart-state]` in logs and tests.
5. Deploy. No data migration, no cookie to rewrite.

Moving a React or Vue app too? The [family's migration guide](https://smart-state.luigimicca.com/migrate) covers every old package.
