---
title: "@smart-state/nuxt"
description: "The Nuxt module: useSmartState, useCookieStorage, payload transfer and nuxt.config defaults."
group: API
order: 250
---

```bash
npm install @smart-state/nuxt
```

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
})
```

Nuxt 3.15+ and 4, on Nitro 2 and 3. Formerly `nuxt-smart-state`; `modules: ['nuxt-smart-state']` keeps working with its last release.

## `useSmartState`

Auto-imported. Named apart from Nuxt's own `useState`, which is per-request server state.

```ts
const [state, setState, controls] = useSmartState(initialValue, options)
```

It takes every [`@smart-state/vue` option](/docs/api/vue), a reactive `storageKey` included, plus:

| Option | Type | Default | |
| --- | --- | --- | --- |
| `payloadKey` | `string \| false` | the `storageKey` | Transfers the server's value to the client in the Nuxt payload. `false` opts out. |

- **A `storageKey` that changes** (a ref, a computed, a getter) is followed. Such a state is not shared through the payload, so a value from `localStorage` appears after hydration.
- **One state per key**, like Nuxt's `useState`: every call with the same key gets the same state, on the server and on the client. It is released when the last component using it unmounts.
- **On the server**, storage is read once per request, and every set (`setState`, `state.value =`, `reset()`, `clear()`) writes through it: with `useCookieStorage()`, a `Set-Cookie` on the response. `partialize` applies to those writes. `syncTabs` and `writeDebounce` are ignored there.
- **On the client**, a value the visitor persisted wins over the server's, which wins over the initial value. The payload is validated with `schema` or `parse` like stored values. It carries the whole value, fields left out by `partialize` included: pass `payloadKey: false` for a state the page must not carry.
- **Hydration**: storage the server can read (`useCookieStorage()`) is read during setup, so the page hydrates straight into the stored value. Any other storage is applied after mount while hydrating. On a page from a shared cache (`swr`, `isr`), rendered for someone else, the visitor's cookie is applied after mount too, without a mismatch. Pass `hydrate` to choose yourself.

## `useSmartSelector` and `useSmartHydrated`

Auto-imported, from `@smart-state/vue`: a slice of a keyed state, and whether the key has hydrated, as read-only refs. A state on `sessionStorage` gets its own payload slot (`session:<storageKey>`), so one key can be used on both storages.

## `useCookieStorage`

```ts
useCookieStorage(options?: CookieStorageOptions): StorageLike
```

Auto-imported. On the server it reads the request's cookies and answers writes with `Set-Cookie` (one per cookie per response); on the client it is `cookieStorage()`. The same encoding on both sides. Call it where the Nuxt context is available: setup, plugins, route middleware.

## Module options

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: {
    // defaults for every useSmartState call; a call's own options win
    defaults: { persist: true, syncTabs: 'broadcast', writeDebounce: 200 },
    // defaults for every useCookieStorage()
    cookie: { days: 30, sameSite: 'strict' },
    // in front of every key, on both sides
    prefix: 'shop:',
  },
})
```

`defaults` takes the options that can live in a config file: `persist`, `storageType`, `syncTabs`, `ttl`, `writeDebounce`, `hydrate`, `deepWatch`, `shallow` and `mergeDefaults`. A default `persist` applies only to calls with a `storageKey`. `lite: true` puts the composables on the [lite engine](/docs/lite).

The options travel in the public runtime config, so an environment variable sets any of them per deploy, whether or not `nuxt.config` mentions it: `NUXT_PUBLIC_SMART_STATE_DEFAULTS_TTL=60000`, `NUXT_PUBLIC_SMART_STATE_COOKIE_SECURE=true`, `NUXT_PUBLIC_SMART_STATE_PREFIX=shop:`.

## Auto-imports

`useSmartState`, `useSmartSelector`, `useSmartHydrated`, `useCookieStorage`, `cookieStorage`, `getSmartState`, `loadSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `clearSmartStates`, `subscribeSmartState`, `declareSmartState`, `pauseSmartStates`, `resumeSmartStates` and `refreshStorage`; without `lite`, also `loadSmartState`, `pick`, `omit`, `shallowEqual`, `migrations`, `throttle` and `fallbackStorage`. The other [functions](/docs/api#functions) are imported from `@smart-state/vue`.

The by-key functions work in the browser. On the server they do nothing, as everywhere.

Types: `UseSmartStateOptions`, `StorageLike`, `StandardSchemaV1`, `CookieStorageOptions`, `SetState`, `UseStateControls`.
