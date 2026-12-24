# Migrating

- [From 1.0 to 1.1](#from-10-to-11)
- [From the old package names](#from-the-old-package-names)
- From another library: [usehooks-ts](https://smart-state.luigimicca.com/docs/from-usehooks-ts), [svelte-persisted-store](https://smart-state.luigimicca.com/docs/from-svelte-persisted-store)

## From 1.0 to 1.1

The stored format is the same, and no export of a public entry was removed. The full page is [moving to 1.1](https://smart-state.luigimicca.com/docs/migrate-1.1); in short:

**Security, Nuxt only.** In 1.0, `@smart-state/nuxt` ignored `partialize` when it wrote a state from the server. Fields you had left out could reach the visitor's cookie through `useCookieStorage()`. If you left out a sensitive field, update, consider the cookies already written exposed, and rotate what can be rotated. The next write from 1.1 replaces a cookie with one that respects `partialize`.

**What may need a change:**

- **One state per storage and key.** Two custom storages on one key used to share one state. Create a custom storage once and pass the same object everywhere, or give it a `name`.
- **A storage with a `name` broadcasts on `vss:<name>:<key>`.** IndexedDB and cookies have one now, so a tab on 1.0 and a tab on 1.1 do not hear each other there until the old one reloads.
- **An updater set before an async storage answers** runs on the stored value. It used to run on the initial value and replace what was stored.
- **Writing the same value renews the `ttl`.**
- **Vue: a function as the initial value of `useState` is called.** To keep a function as the state, wrap it: `useState(() => fn)`.
- **`@smart-state/core/internal`**, which semver does not cover, lost `joinChannel`, `releaseStore` and other plumbing.

## From the old package names

`smart-state`, `vue-smart-state` and `nuxt-smart-state` are now `@smart-state/react`, `@smart-state/vue` and `@smart-state/nuxt`, three bindings of one engine, `@smart-state/core`, with two new siblings, `@smart-state/solid` and `@smart-state/svelte`.

**Nothing breaks if you do nothing.** Version 0.5.0 of each old package re-exports the new one and prints nothing. The old names get no further releases, though, so move when convenient: it takes a minute.

**Your users' stored data needs nothing.** The format is the same byte for byte: values saved by 0.4 read the same in 0.5, in both directions.

### React (`smart-state` → `@smart-state/react`)

```bash
npm uninstall smart-state
npm install @smart-state/react
```

```diff
-import { useSmartState, useSmartSelector, cookieStorage } from 'smart-state'
+import { useSmartState, useSmartSelector, cookieStorage } from '@smart-state/react'

-import { readSmartCookie } from 'smart-state/server'
+import { readSmartCookie } from '@smart-state/react/server'

-declare module 'smart-state' {
+declare module '@smart-state/react' {
   interface SmartStateRegistry {
     theme: 'light' | 'dark'
   }
 }
```

A search and replace of `'smart-state'` → `'@smart-state/react'` and `'smart-state/server'` → `'@smart-state/react/server'` does it. Everything else is unchanged: the hooks, `getSmartState` & co., the options and the `'use client'` boundary.

### Vue (`vue-smart-state` → `@smart-state/vue`)

```bash
npm uninstall vue-smart-state
npm install @smart-state/vue
```

```diff
-import { useState, cookieStorage, readSmartCookie, SmartStatePlugin } from 'vue-smart-state'
+import { useState, cookieStorage, readSmartCookie, SmartStatePlugin } from '@smart-state/vue'
```

Unchanged: `useState`, the reactive storage key, `deepWatch`, `shallow`, `hydrate`, the plugin and every option. One visible difference: log messages start with `[smart-state]` instead of `[vue-smart-state]`, in case you filter on them.

### Nuxt (`nuxt-smart-state` → `@smart-state/nuxt`)

```bash
npm uninstall nuxt-smart-state
npm install @smart-state/nuxt
```

```diff
 export default defineNuxtConfig({
-  modules: ['nuxt-smart-state'],
+  modules: ['@smart-state/nuxt'],
   smartState: { defaults: { syncTabs: true } } // unchanged
 })
```

The auto-imports (`useSmartState`, `useCookieStorage`, `cookieStorage` and the types) and the `NUXT_PUBLIC_SMART_STATE_*` variables are unchanged. If your code imported from `vue-smart-state` directly, change it to `@smart-state/vue`. Log messages start with `[smart-state]`.

### What else is new in 0.5

- **One store per key, across frameworks.** React, Solid, Svelte and vanilla stores on the same key in one page are one store; a Vue `useState` on that key follows it too, in both directions, without waiting for a tab-sync event.
- **`@smart-state/core`**: `createSmartState(initial, options)` for plain TypeScript (`get`, `set`, `subscribe`, `reset`, `clear`, `flush`, `destroy`), and the by-key functions.
- **`@smart-state/solid`** and **`@smart-state/svelte`**.
- **`cookieStorage()` returns the same object for the same options** in React too (it already did in Vue).
- **Error messages are the same in every package**: a value stored by a newer version reports `stored version 3 of key "k" is newer than version 2`, and a schema failure reports `schema validation failed for key "k": <issues>`. If you matched on the old React wording (`stored value has version…`, `schema rejected stored value…`), update the match.

### Typed keys and the old names

`SmartStateRegistry` lives in `@smart-state/core` and every package re-exports it: augmenting `'@smart-state/react'`, `'@smart-state/solid'`, `'@smart-state/svelte'`, `'@smart-state/core'`, or still `'smart-state'` through the re-exporting 0.5.0, adds to the same interface.
