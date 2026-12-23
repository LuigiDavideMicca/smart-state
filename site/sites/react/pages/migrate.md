---
title: Migrating from smart-state
description: "Move from smart-state 0.4 to @smart-state/react: the install, the imports that change, typed keys, and why your users' stored data needs nothing."
h1: From smart-state
h1em: to @smart-state/react.
---

`smart-state` is now `@smart-state/react`. Same hooks, same options, same behaviour, same bytes in storage: the package moved into a scoped family, beside an engine of its own (`@smart-state/core`) and bindings for Vue, Nuxt, Solid and Svelte. Moving takes a couple of minutes.

| Before (0.4) | Now (0.5) |
| --- | --- |
| `smart-state` | `@smart-state/react` |
| `smart-state/server` | `@smart-state/react/server` |
| `declare module 'smart-state'` | `declare module '@smart-state/react'` |

## Nothing breaks if you do nothing

`smart-state` 0.5.0 is the last release under the old name. It re-exports `@smart-state/react`, with the same exports, the same `/server` entry, and no warning printed. An app on `smart-state` keeps working; it just won't get anything new. Move when it suits you.

## Install the new name

```bash
npm uninstall smart-state
npm install @smart-state/react
```

With pnpm, yarn or bun, the same two commands with `remove` and `add`. React 18 or later, as before.

## The imports

```diff
-import { useSmartState, useSmartSelector, cookieStorage } from 'smart-state'
+import { useSmartState, useSmartSelector, cookieStorage } from '@smart-state/react'

-import { readSmartCookie } from 'smart-state/server'
+import { readSmartCookie } from '@smart-state/react/server'
```

A project-wide search and replace does it: `'smart-state'` → `'@smart-state/react'`, then `'smart-state/server'` → `'@smart-state/react/server'`. Every export has the same name and the same signature: `useSmartState`, `useSmartSelector`, `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `cookieStorage`, `readSmartCookie` and every type.

The `'use client'` boundary is where it was: the main entry has it, `/server` does not. Server Components that called `readSmartCookie` from `smart-state/server` call it from `@smart-state/react/server`.

## Typed keys

```diff
-declare module 'smart-state' {
+declare module '@smart-state/react' {
   interface SmartStateRegistry {
     theme: 'light' | 'dark'
   }
 }
```

Until you change it, the old declaration still works through `smart-state` 0.5.0: the registry now lives in `@smart-state/core`, and every name re-exports the same interface. Once you uninstall `smart-state`, the old `declare module` has nothing to augment, so move both together.

## Your users' data

Nothing to do. The stored format is the same byte for byte: values saved by 0.4 read the same in 0.5, and the other way round, so a rollback is safe too. Keys, TTL envelopes, versions and the `vss:<key>` channel names are unchanged, so a tab still on the old build and a tab on the new one keep syncing during a deploy.

## Error messages

The errors passed to `onError` now read the same in every package of the family, and name the key. If you match on their text (in a test, or in error reporting), update the match:

| Case | 0.4 | 0.5 |
| --- | --- | --- |
| A stored value from a newer `version` | `stored value has version…` | `stored version 3 of key "cart" is newer than version 2` |
| A value the schema rejects | `schema rejected stored value…` | `schema validation failed for key "cart": <issues>` |

A cookie over the 4 KB limit reports `cookie "<key>" is <n> bytes, over the 4096-byte limit`, and log lines start with `[smart-state]`.

## What else is new for React

- **`cookieStorage()` returns the same object for the same options.** Calling it inline in a render, or in two components, gives one storage. Code that compared storage objects by identity is the only code that could notice.
- **One store per key, across frameworks.** A `useSmartState` and a Solid, Svelte or plain TypeScript state on the same key in one page are one store; a Vue `useState` on that key follows it in the same tick. Useful for micro-frontends and gradual rewrites: see [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).
- **`createSmartState` for code outside React**, in `@smart-state/core`: a state with `get`, `set`, `subscribe`, `reset`, `clear`, `flush` and `destroy`, shared with your hooks by key. See [Outside React](/docs/outside-react#a-store-without-react).
- **A new home for the docs.** This site, react-smart-state.luigimicca.com, is the guide for React. The family site, [smart-state.luigimicca.com](https://smart-state.luigimicca.com), covers every framework at once.

Everything else, from the hook's behaviour on the server to how a debounced write is flushed, is unchanged: every test of `smart-state` 0.4 passes against `@smart-state/react`. The full list of changes is in the [changelog](/changelog).

## Checklist

1. `npm uninstall smart-state && npm install @smart-state/react`
2. Replace `'smart-state'` with `'@smart-state/react'` and `'smart-state/server'` with `'@smart-state/react/server'`.
3. Move `declare module 'smart-state'` to `declare module '@smart-state/react'`.
4. If anything matches on error messages, update the text.
5. Ship. Your users' stored state comes along untouched.
