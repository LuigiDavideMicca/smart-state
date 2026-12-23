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
const [state, setState, { reset, clear, flush }] = useSmartState(initialValue, options)
```

It takes every [`@smart-state/vue` option](/docs/api/vue) except a reactive `storageKey` (here it is a plain string: it also keys the payload and the shared state), plus:

| Option | Type | Default | |
| --- | --- | --- | --- |
| `payloadKey` | `string \| false` | the `storageKey` | Transfers the server's value to the client in the Nuxt payload. `false` opts out. |

- **One state per key**, like Nuxt's `useState`: every call with the same key gets the same state, on the server and on the client. It is released when the last component using it unmounts.
- **On the server**, storage is read once per request, and every set (`setState`, `state.value =`, `reset()`, `clear()`) writes through it: with `useCookieStorage()`, a `Set-Cookie` on the response. `syncTabs` and `writeDebounce` are ignored there.
- **On the client**, a value the visitor persisted wins over the server's, which wins over the initial value. The payload is validated with `schema` or `parse` like stored values.
- **Hydration**: storage the server can read (`useCookieStorage()`) is read during setup, so the page hydrates straight into the stored value. Any other storage is applied after mount while hydrating. Pass `hydrate` to choose yourself.

## `useSmartSelector`

Auto-imported, from `@smart-state/vue`: a slice of a keyed state as a read-only ref. A state on `sessionStorage` gets its own payload slot (`session:<storageKey>`), so one key can be used on both storages.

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
  },
})
```

`defaults` takes the options that can live in a config file: `persist`, `storageType`, `syncTabs`, `ttl`, `writeDebounce`, `hydrate`, `deepWatch`, `shallow` and `mergeDefaults`. A default `persist` applies only to calls with a `storageKey`. They travel in the public runtime config, so `NUXT_PUBLIC_SMART_STATE_*` variables override them per environment.

## Auto-imported types

`UseSmartStateOptions`, `StorageLike`, `StandardSchemaV1`, `CookieStorageOptions`, `SetState`, `UseStateControls`.
