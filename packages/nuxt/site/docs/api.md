Everything `nuxt-smart-state` adds to an app. The module registers auto-imports and nothing else at run time: no plugin, no middleware, no server route.

## Auto-imports

| Name | Kind | From |
| --- | --- | --- |
| [`useSmartState`](#usesmartstate) | Composable | the module, around vue-smart-state's `useState` |
| [`useCookieStorage`](#usecookiestorage) | Composable | the module |
| [`cookieStorage`](#cookiestorage) | Storage adapter | vue-smart-state, re-exported |
| `UseSmartStateOptions`, `StorageLike`, `StandardSchemaV1`, `CookieStorageOptions`, `SetState`, `UseStateControls` | Types | see [TypeScript](/docs/typescript) |

### useSmartState

```ts
function useSmartState<T>(
  initialValue: T,
  options?: UseSmartStateOptions<T>
): [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]
```

The state, its setter, and `{ reset, clear, flush }`. The options are vue-smart-state's, with a string `storageKey` and the added `payloadKey`, over the module's [defaults](/docs/module-options). [Getting started](/docs/getting-started) · [Options](/docs/options).

- **Server:** storage is read once per key per request; the value goes into the payload under `payloadKey` (or the `storageKey`); every write goes through the storage at once; `syncTabs` and `writeDebounce` are ignored. [Writing on the server](/docs/server-writes).
- **Browser:** vue-smart-state's state, with the real initial value; the payload fills in when storage holds nothing usable, after `schema` or `parse` accept it; storage the server could not read is applied after mount while the page hydrates. [Payload and hydration](/docs/payload-and-hydration).
- **Both:** one state per key per app, released when the last component using it unmounts; `payloadKey: false` opts out.

### useCookieStorage

```ts
function useCookieStorage(options?: CookieStorageOptions): StorageLike
```

A storage adapter over cookies that the server reads from the request and answers with `Set-Cookie`, on Nitro 2 and 3; in the browser, vue-smart-state's `cookieStorage()`, one per set of options. Options not given come from [`smartState.cookie`](/docs/module-options#cookie). Call it where the Nuxt context is available. [useCookieStorage](/docs/cookies).

### cookieStorage

```ts
function cookieStorage(options?: CookieStorageOptions): StorageLike
```

vue-smart-state's storage adapter over `document.cookie`. On the server it reads nothing and writes nothing, so a page using it switches to the stored value after hydration. Use `useCookieStorage()` when the server should render the value.

## The controls

| | |
| --- | --- |
| `reset()` | Restores the initial value you passed, and persists it. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending debounced value now; on the server, where writes are immediate, it does nothing. |

## Module options

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-smart-state'],
  smartState: {
    defaults: {},
    cookie: {}
  }
})
```

| Key | Type | |
| --- | --- | --- |
| `defaults` | `persist`, `storageType`, `syncTabs`, `ttl`, `writeDebounce`, `hydrate`, `deepWatch`, `shallow`, `mergeDefaults` (boolean) | Defaults for every `useSmartState` call. A default `persist` applies only to calls with a `storageKey`. |
| `cookie` | `CookieStorageOptions` | Defaults for every `useCookieStorage()`. |

Both go into the public runtime config, under `smartState`, so `NUXT_PUBLIC_SMART_STATE_*` variables override them per deploy, for the keys set in `nuxt.config`. [Module options](/docs/module-options).

## Package exports

```ts
import smartStateModule, { type ModuleOptions } from 'nuxt-smart-state'
```

The default export is the Nuxt module; `ModuleOptions` is the type of `smartState`. Config key `smartState`; compatibility `nuxt >= 3.15.0`. Runtime dependencies: `@nuxt/kit` and `vue-smart-state` `^0.4.0`, with `nuxt` `^3.15.0 || ^4.0.0` as a peer.

## The stored format

Plain JSON, or an envelope when the call has a `ttl` or a `version`:

```json
{ "__vss": 1, "value": "\"dark\"", "expires": 1767225600000, "v": 2 }
```

`value` is the serialized state, as a string; `expires` is a timestamp in milliseconds; `v` is the `version`. Cookie names and values are encoded with `encodeURIComponent`. The format is shared with `smart-state` and `vue-smart-state`, so all three read each other's entries.
