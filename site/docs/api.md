---
title: API reference
description: Every package of the family, what it exports and every option.
group: Reference
order: 210
---

Six packages, one engine. Each framework's package re-exports what it needs from `@smart-state/core`, so you install one package and import from it.

| Package | For | Main export | Reference |
| --- | --- | --- | --- |
| `@smart-state/react` | React 18+, Next.js | `useSmartState` | [React](/docs/api/react) |
| `@smart-state/vue` | Vue 3.2+ | `useState` | [Vue](/docs/api/vue) |
| `@smart-state/nuxt` | Nuxt 3.15+ and 4 | `useSmartState` (auto-imported) | [Nuxt](/docs/api/nuxt) |
| `@smart-state/solid` | solid-js 1.8+ and 2 | `createSmartState` | [Solid](/docs/api/solid) |
| `@smart-state/svelte` | Svelte 5.7+ | `smartState` | [Svelte](/docs/api/svelte) |
| `@smart-state/core` | anything, the server | `createSmartState` | [Core](/docs/api/core) |

`smart-state`, `vue-smart-state` and `nuxt-smart-state` are the names these packages had before 0.5.0: their last release re-exports the new ones. See [migrating](/migrate).

## Options

The same options, with the same names and meanings, in every package.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist the value. Requires `storageKey`. |
| `storageKey` | `string` | | The storage key, and the key the state is shared under. In Vue, also a ref, a computed or a getter. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `StorageLike` | | A custom backend, such as `cookieStorage()`. Wins over `storageType`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync). |
| `ttl` | `number` (ms) | | [Expiry](/docs/ttl), counted from the last write. |
| `writeDebounce` | `number` (ms) | | [Debounced writes](/docs/debounce-and-flush). |
| `serializer` | `{ read, write }` | JSON | Custom (de)serialization. |
| `schema` | Standard Schema | | [Validation](/docs/validation-and-migrations) of stored and synced values. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validation with a function that throws. |
| `version` | `number` | | The [version](/docs/validation-and-migrations#versions-and-migrations) of the stored shape. |
| `migrate` | `(value, fromVersion) => T \| undefined` | | Upgrades older versions; `undefined` discards. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Merges a stored object over the initial one. |
| `onError` | `(error, context) => void` | `console.warn` | Read, write and sync failures. |

Vue and Nuxt add `shallow`, `deepWatch` and `hydrate`; Nuxt adds `payloadKey`. Their pages say how.

## The by-key functions

`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState` and `subscribeSmartState`, exported by the React, Solid, Svelte and core packages: see [By key, from anywhere](/docs/outside-react).

## Cookies

`cookieStorage(options?)` and `readSmartCookie(cookieHeader, key, options?)`, exported by every package: see [Cookies and SSR](/docs/cookies-and-ssr).
