---
title: API reference
description: Every auto-import, every module option and every export of @smart-state/nuxt.
group: Reference
order: 110
---

Everything `@smart-state/nuxt` adds to an app. The module registers auto-imports and public runtime config, and nothing else: no plugin, no middleware, no server route.

## Auto-imports

| Name | Kind | What it is |
| --- | --- | --- |
| [`useSmartState`](#usesmartstate) | Composable | The module's, around `@smart-state/vue`'s `useState`. |
| [`useCookieStorage`](#usecookiestorage) | Composable | The module's: cookies on both sides. |
| `useSmartSelector`, `useSmartHydrated` | Composables | A [slice](https://smart-state.luigimicca.com/docs/selectors) of a key, and whether its stored value [has been read](https://smart-state.luigimicca.com/docs/hydration), as read-only refs. |
| `getSmartState`, `loadSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `clearSmartStates`, `subscribeSmartState`, `declareSmartState` | Functions | [By key](https://smart-state.luigimicca.com/docs/outside-react), from anywhere in the browser. |
| `pauseSmartStates`, `resumeSmartStates` | Functions | [Cookie consent](https://smart-state.luigimicca.com/docs/consent). |
| `pick`, `omit`, `throttle`, `migrations`, `shallowEqual` | Helpers | For `partialize`, `writeDebounce`, `migrate` and selectors. Not auto-imported with `lite: true`, and neither are `loadSmartState` and `fallbackStorage`. |
| `fallbackStorage`, `refreshStorage` | Functions | [The first storage that works](https://smart-state.luigimicca.com/docs/persistence), and re-reading one that changed from outside. |
| [`cookieStorage`](#cookiestorage) | Storage | `@smart-state/vue`'s, re-exported. |
| `UseSmartStateOptions`, `StorageLike`, `StandardSchemaV1`, `CookieStorageOptions`, `SetState`, `UseStateControls` | Types | See [TypeScript](/docs/typescript#auto-imported-types). |

### useSmartState

```ts
function useSmartState<T>(
  initialValue: T | (() => T),
  options?: UseSmartStateOptions<T>
): [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]
```

The state, its setter, and the [controls](#the-controls). The options are those of `@smart-state/vue` plus `payloadKey`, on top of the module's [defaults](/docs/module-options#defaults). See [Getting started](/docs/getting-started) and [Options](/docs/options).

- **Server:** storage is read once per key per request; the value goes into the payload under `payloadKey` (or the `storageKey`); every write goes through the storage at once; `syncTabs` and `writeDebounce` are ignored. See [Writing on the server](/docs/server-writes).
- **Browser:** `@smart-state/vue`'s state, with the real initial value; the payload fills in when storage holds nothing usable, once `schema` or `parse` accepts it; storage the server could not read is applied after mount while the page hydrates. See [Payload and hydration](/docs/payload-and-hydration).
- **Both:** one state per key per app, released when the last component using it unmounts; `payloadKey: false` opts out.

### useCookieStorage

```ts
function useCookieStorage(options?: CookieStorageOptions): StorageLike
```

A storage backend over cookies that the server reads from the request and answers with `Set-Cookie`, on Nitro 2 and 3; in the browser, `@smart-state/vue`'s `cookieStorage()`, one object per set of options. Options not given come from [`smartState.cookie`](/docs/module-options#cookie). Call it where the Nuxt context is available. See [useCookieStorage](/docs/cookies).

### cookieStorage

```ts
function cookieStorage(options?: CookieStorageOptions): StorageLike
```

`@smart-state/vue`'s storage over `document.cookie`. On the server it reads nothing and writes nothing, so a page using it switches to the stored value after hydration. Use `useCookieStorage()` when the server should render the value.

## The controls

| | |
| --- | --- |
| `reset()` | Goes back to the initial value you passed, and persists it. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending debounced value now; on the server, where writes are immediate, it does nothing. |
| `hydrated()`, `onHydrated(fn)`, `whenHydrated()`, `rehydrate()` | Whether the stored value has been read, a listener and a promise for it, and a fresh read. `hydrated()` is reactive, and `false` on the server. |
| `persistent()` | Whether what you set is being kept. |

## Module options

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: {
    defaults: {},
    cookie: {},
    prefix: '',
    lite: false,
  },
})
```

| Key | Type | |
| --- | --- | --- |
| `defaults` | `persist`, `storageType`, `syncTabs`, `ttl`, `writeDebounce`, `hydrate`, `deepWatch`, `shallow`, `mergeDefaults` (boolean) | Defaults for every `useSmartState` call. A default `persist` applies only to calls with a `storageKey`. |
| `cookie` | `CookieStorageOptions` | Defaults for every `useCookieStorage()`. |
| `prefix` | `string` | In front of every storage key, on the server and in the browser. |
| `lite` | `boolean` | Runs the composables on the [lite engine](https://smart-state.luigimicca.com/docs/lite). |

They go into the public runtime config, under `smartState`, so `NUXT_PUBLIC_SMART_STATE_*` variables set them per deploy. See [Module options](/docs/module-options#changing-them-per-deploy).

## Package exports

```ts
import smartStateModule, { type ModuleOptions } from '@smart-state/nuxt'
```

The default export is the Nuxt module; `ModuleOptions` is the type of `smartState`. Config key `smartState`; compatibility `nuxt >= 3.15.0`. Runtime dependencies: `@nuxt/kit`, `@smart-state/vue` and `@smart-state/core`, with `nuxt` `^3.15.0 || ^4.0.0` as a peer.

`nuxt-smart-state` 0.5.0, the old name, re-exports this module and its types. See [the migration guide](/migrate).

What is not auto-imported comes from `@smart-state/vue`: `mergeDeep`, `memoryStorage`, `smartStateKeys`, `readSmartCookie`.

## The stored format

Plain JSON, or an envelope when the call has a `ttl` or a `version`:

```json
{ "__vss": 1, "value": "\"dark\"", "expires": 1767225600000, "v": 2 }
```

`value` is the serialized state, as a string; `expires` is a timestamp in milliseconds; `v` is the `version`. Cookie names and values are encoded with `encodeURIComponent`. Every smart-state package (React, Vue, Solid, Svelte, the vanilla core and this module) reads and writes this format, so apps on one origin share their entries, whatever they are written in.
