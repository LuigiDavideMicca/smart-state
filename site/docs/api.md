---
title: API reference
description: Every package of the family, what it exports and every option.
group: Reference
order: 210
---

Six packages, one engine. Each framework's package re-exports what it needs from `@smart-state/core`, so you install one package and import from it. The opt-in entries (`idb`, `url`, `history`, `serializers`, `compress`, `crypto`, `devtools`) always come from `@smart-state/core/…`: under a strict package manager such as pnpm, add `@smart-state/core` to your own dependencies too.

| Package | For | Main export | Reference |
| --- | --- | --- | --- |
| `@smart-state/react` | React 18+, Next.js | `useSmartState` | [React](/docs/api/react) |
| `@smart-state/vue` | Vue 3.3+ | `useState` | [Vue](/docs/api/vue) |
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
| `storageKey` | `string` | | The storage key, and the key the state is shared under. In Vue and Nuxt also a ref, a computed or a getter; in Solid also an accessor. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `AsyncStorageLike` | | A custom storage, sync or async, such as `cookieStorage()`. Wins over `storageType`. Create it once, or give it a `name`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync). |
| `ttl` | `number` (ms) | | [Expiry](/docs/ttl), counted from the last write. |
| `onExpire` | `() => void` | | Called when the value expires in an open tab, or is found expired in storage. |
| `writeDebounce` | `number` (ms), or `throttle(ms)` | | [Debounced writes](/docs/debounce-and-flush). `0` joins the writes of one tick; `throttle(ms)` writes at most once every `ms` milliseconds. |
| `partialize` | `(value) => Partial<T>`, `pick()`, `omit()` | | [Persist only part](/docs/serializers#persisting-part-of-a-value) of the value. |
| `serializer` | `{ read, write }` | JSON | Custom (de)serialization, sync or async. |
| `schema` | Standard Schema | | [Validation](/docs/validation-and-migrations) of stored and synced values. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validation with a function that throws. |
| `version` | `number` | | The [version](/docs/validation-and-migrations#versions-and-migrations) of the stored shape. |
| `migrate` | `(value, fromVersion) => T \| undefined` | | Upgrades older versions; `undefined` discards. [`migrations()`](/docs/validation-and-migrations#one-step-per-version) builds one from steps. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Merges a stored object over the initial one. |
| `onError` | `(error, context) => void` | `console.warn` | Read, write and sync failures. |

The [lite engine](/docs/lite) takes `persist`, `storageKey`, `storageType`, a synchronous `storage` and `serializer`, `syncTabs: true` and `onError`.

Vue and Nuxt add `shallow`, `deepWatch` and `hydrate`; Nuxt adds `payloadKey`. Their pages say how.

## The same thing in each package

| | React | Vue | Nuxt | Solid | Svelte | Core |
| --- | --- | --- | --- | --- | --- | --- |
| A state | `useSmartState` | `useState`, or `useSmartState` | `useSmartState` | `createSmartState` | `smartState` | `createSmartState` |
| The value | `value` | `ref.value` | `ref.value` | `value()` | `.current` | `.get()` |
| The controls | third element | third element | third element | third element | on the state | on the state |
| A slice of a key | `useSmartSelector` | `useSmartSelector` | `useSmartSelector` | `createSmartSelector` | `smartSelector` | `state.select` |
| Has a key hydrated? | `useSmartHydrated` | `useSmartHydrated` | `useSmartHydrated` | `createSmartHydrated` | `smartHydrated` | `state.hydrated()` |
| `controls.hydrated()` is reactive | no | yes | yes | yes | yes | no |
| Lite engine | `/lite` | `/lite` | `lite: true` in `nuxt.config` | `/lite` | `/lite` | `/lite` |

## The controls

| | |
| --- | --- |
| `reset()` | Back to the initial value, persisted. |
| `clear()` | Removes the stored entry, back to the initial value. |
| `flush()` | Writes a pending value now; resolves once every write has landed. |
| `hydrated()`, `onHydrated(listener)`, `whenHydrated()`, `rehydrate()` | [Hydration](/docs/hydration). |
| `persistent()` | Whether what you set is [being kept](/docs/persistence#when-storage-may-be-missing). |

## Functions

Exported by every package. In Nuxt the common ones are [auto-imported](/docs/api/nuxt#auto-imports), and the rest come from `@smart-state/vue`.

| | |
| --- | --- |
| `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState` | One key, [from anywhere](/docs/outside-react). |
| `declareSmartState`, `loadSmartState` | [A key without a component](/docs/outside-react#declare-a-key-before-using-it), and its value once read. |
| `clearSmartStates`, `smartStateKeys` | [Every key](/docs/consent#deleting-what-was-stored) at once. |
| `pauseSmartStates`, `resumeSmartStates` | [Cookie consent](/docs/consent). |
| `configureSmartState` | [Prefix, `onError`, workers](/docs/app-settings). |
| `cookieStorage`, `readSmartCookie`, `readSmartCookieAsync` | [Cookies and SSR](/docs/cookies-and-ssr). |
| `memoryStorage`, `fallbackStorage` | [When storage may be missing](/docs/persistence#when-storage-may-be-missing). |
| `refreshStorage` | [Tell the states](/docs/persistence#which-storage) that a storage changed from outside. |
| `throttle`, `migrations` | Helpers for [`writeDebounce`](/docs/debounce-and-flush#throttle-instead) and [`migrate`](/docs/validation-and-migrations#one-step-per-version). |
| `pick`, `omit`, `mergeDeep`, `shallowEqual` | Helpers for [`partialize`](/docs/serializers#persisting-part-of-a-value), `mergeDefaults` and [selectors](/docs/selectors). |
