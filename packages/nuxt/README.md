# @smart-state/nuxt

Nuxt 3/4 module for [`@smart-state/vue`](../vue): an auto-imported, SSR-safe `useSmartState` composable with persistence, cookie storage without hydration flash, schema validation (Standard Schema: Zod 4, Valibot, ArkType…), versioned migrations, cross-tab sync, TTL expiry and debounced writes. No configuration needed; app-wide defaults go in `nuxt.config`.

[![npm](https://img.shields.io/npm/v/@smart-state/nuxt)](https://www.npmjs.com/package/@smart-state/nuxt)
[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@smart-state/nuxt)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com/nuxt](https://smart-state.luigimicca.com/nuxt)**: see the theme read from a cookie before the first byte, and try tab sync and TTL in your browser.

Part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state). **Coming from `nuxt-smart-state`?** It is this module, renamed: see [Migrating](#migrating-from-nuxt-smart-state).

## Installation

```bash
npm install @smart-state/nuxt
# or: pnpm add / bun add / yarn add
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt']
})
```

Works with Nuxt 3.15+ and Nuxt 4, on Nitro 2 and Nitro 3. It brings in `@smart-state/vue` (and its engine, `@smart-state/core`) as its only runtime dependencies besides `@nuxt/kit` (no `h3`: it uses the request event Nuxt hands it). No configuration needed; the options below are optional.

## Module options

Defaults shared by the whole app go in `nuxt.config`, under `smartState`. A call's own options always win.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: {
    // defaults for every useSmartState call
    defaults: { persist: true, syncTabs: 'broadcast', writeDebounce: 200 },
    // defaults for every useCookieStorage()
    cookie: { days: 30, sameSite: 'strict' },
    // in front of every key, on the server and in the browser
    prefix: 'shop:'
  }
})
```

```vue
<script setup lang="ts">
// persisted, synced across tabs and debounced, from the defaults above
const [prefs] = useSmartState({ compact: false }, { storageKey: 'prefs' })
// a call's own options win
const [draft] = useSmartState('', { storageKey: 'draft', persist: false })
// a 30-day strict cookie; days: 1 overrides just this one
const [theme] = useSmartState('light', { storageKey: 'theme', storage: useCookieStorage() })
const [banner] = useSmartState(true, { storageKey: 'banner', storage: useCookieStorage({ days: 1 }) })
</script>
```

- `defaults` takes the options that can live in a config file: `persist`, `storageType`, `syncTabs`, `ttl`, `writeDebounce`, `hydrate`, `deepWatch`, `shallow` and `mergeDefaults` (`true`/`false`). A default `persist` applies only to calls with a `storageKey`, so state without one stays in memory, without a warning.
- `cookie` takes the `useCookieStorage()` options: `days`, `maxAge`, `path`, `domain`, `sameSite`, `secure`, `partitioned`.
- `prefix` goes in front of every storage key.
- `lite: true` runs the same composables on the [lite engine](https://smart-state.luigimicca.com/docs/lite), about a third smaller: no `ttl`, versions, validation, debounce, `partialize`, `BroadcastChannel` or async storage.

The options travel in the public runtime config, so an environment variable can set any of them per deploy, whether or not `nuxt.config` mentions it: `NUXT_PUBLIC_SMART_STATE_COOKIE_SECURE=true` turns on secure cookies in production only, and `NUXT_PUBLIC_SMART_STATE_DEFAULTS_TTL=60000` sets a default expiry.

## No flash of the wrong theme

The flagship recipe. `localStorage` is invisible to the server, so a persisted theme normally flashes from the default to the real one on hydration. Cookies travel with the request — store the state in one and the server renders the right value on first paint:

```vue
<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage()
})
</script>
```

`useCookieStorage()` (auto-imported) is a `StorageLike` the server can read:

- **On the server** it reads the cookies of the incoming request and answers every write with a `Set-Cookie` header. It needs the request, so call it where the Nuxt context is available (setup, plugins, route middleware). It works on Nitro 2 (h3 v1) and Nitro 3 (h3 v2, web `Request`/`Response`), and writes a cookie once per response: a later write for the same name, domain and path replaces the earlier `Set-Cookie`.
- **On the client** it is `@smart-state/vue`'s `cookieStorage()` over `document.cookie`, so it keeps working after the component that created it is gone (a debounced write still lands after navigating away).

It takes the same options as `cookieStorage` (`days`, `maxAge`, `path`, `domain`, `sameSite`, `secure`, `partitioned`; `domain: '.example.com'` shares the cookie with subdomains) and writes the same format — cookie name and value both `encodeURIComponent`-encoded — so either can read what the other wrote.

The plain `cookieStorage()` is auto-imported too, but the server cannot read it: a page using it renders the initial value and switches to the cookie value after hydration (a flash). Use it for client-only state; use `useCookieStorage()` whenever the server should render the stored value.

## Usage

`useSmartState` is auto-imported everywhere — no import statement needed:

```vue
<script setup lang="ts">
const [prefs, setPrefs, { reset, clear, flush }] = useSmartState({ compact: false, perPage: 20 }, {
  persist: true,
  storageKey: 'prefs',
  syncTabs: 'broadcast',
  version: 2,
  migrate: (old, from) => (from === 1 ? upgrade(old) : undefined),
  schema: prefsSchema, // any Standard Schema: Zod 4, Valibot, ArkType…
  mergeDefaults: true
})
</script>
```

Every [`@smart-state/vue` option](../vue#options) passes straight through: `persist`, `storageType`, `storage`, `ttl`, `onExpire`, `writeDebounce`, `partialize`, `serializer`, `schema`, `parse`, `version`, `migrate`, `mergeDefaults`, `syncTabs` (incl. `'broadcast'`), `shallow`, `deepWatch`, `hydrate`, `onError`. `storageKey` may be a ref, a computed or a getter: the state follows it. Such a state is not shared through the payload, so a value kept in `localStorage` appears after hydration. The third tuple element holds the controls:

- `reset()` — back to the **initial value** you passed (persisted too),
- `clear()` — removes the stored entry and goes back to the initial value,
- `flush()` — writes a pending debounced value now,
- `hydrated()`, `onHydrated()`, `whenHydrated()`, `rehydrate()` and `persistent()` — whether the stored value has arrived, and whether what you set is being kept.

A value that expires (`ttl`) or is removed in another tab also falls back to the initial value — never to the value the server sent.

The `StorageLike`, `StandardSchemaV1`, `UseSmartStateOptions`, `CookieStorageOptions`, `SetState` and `UseStateControls` types are auto-imported too.

### Also auto-imported

`useSmartSelector('cart', (cart) => cart?.items.length ?? 0)` follows a slice of a key, and `useSmartHydrated('cart')` says whether its stored value has been read; both are read-only refs. By key, from anywhere in the browser: `getSmartState`, `loadSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `clearSmartStates`, `subscribeSmartState` and `declareSmartState`. For [cookie consent](https://smart-state.luigimicca.com/docs/consent): `pauseSmartStates` and `resumeSmartStates`.

So are `refreshStorage`, `fallbackStorage` and the helpers `pick`, `omit`, `throttle`, `migrations` and `shallowEqual`. `mergeDeep` and `memoryStorage` are imported from `@smart-state/vue`. With `lite: true`, `loadSmartState`, `fallbackStorage` and the helpers are not auto-imported.

### One state per key

Like Nuxt's `useState`, every `useSmartState` call with the same key (`payloadKey`, or `storageKey` when there is none) gets the same state on the server and on the client: two components using `theme` see each other's changes, and a component mounted later sees the current value. The first call creates the state, so its initial value applies; options from later calls are merged in. Give every call for one key the same options: on the server each call writes through its own storage options, so differing ones disagree between server and client. The shared state is released when the last component using it unmounts — its value stays in the payload and in storage for the next one — so dynamic keys (`'post-' + id`) do not pile up. With `payloadKey: false` each call gets its own instance (instances persisting under the same storage and key still stay in sync, through `@smart-state/vue`).

## Server → client payload, included

Values set during SSR travel to the client through the Nuxt payload — like Nuxt's own `useState` — and *then* keep all the smart behaviour on the client:

```ts
const [locale, setLocale] = useSmartState('en', {
  persist: true,
  storageKey: 'locale'
})

if (import.meta.server) {
  setLocale(detectFromHeaders()) // reaches the client in the payload
}
```

Precedence on the client is deliberate: **a value the visitor persisted on their device wins over the server-computed one**, which wins over the initial value. The payload only fills in when storage holds nothing usable (nothing stored, expired, or rejected by `schema`/`parse`); a server value adopted that way is then persisted on the device. Payload transfer is keyed on `storageKey` (override with `payloadKey`, or disable it with `payloadKey: false`); like Nuxt's `useState`, it requires JSON-serializable values.

Payload values crossed the server → client wire, so they get the same treatment as values hydrated from storage: `schema` (or `parse`) validates them on the client, and rejected values are ignored. `version`/`migrate`/`mergeDefaults` don't apply to the payload — it was produced by the same deploy that reads it.

The payload carries the whole value. `partialize` decides what is stored, not what is sent in the page: for a state with a field the page must not carry, do not set that field on the server, or pass `payloadKey: false`.

### Setting state on the server

On the server, `setState`, `state.value = …`, `reset()` and `clear()` write through the storage right away — with `useCookieStorage()` that is a `Set-Cookie` on the response, in the same format the client writes (including the TTL/version envelope, and without the fields `partialize` leaves out; 1.0 ignored `partialize` here, see [moving to 1.1](https://smart-state.luigimicca.com/docs/migrate-1.1#security-partialize-in-nuxt)). Mutating a nested property (`state.value.compact = true`) changes the rendered value but is not persisted on the server: assign a new value instead. `syncTabs` and `writeDebounce` are ignored on the server, so no `BroadcastChannel` or timer outlives a request (and `nuxi generate` exits when it is done).

### Hydration

The first client render has to match the server's HTML. Storage the server can read (`useCookieStorage()`) is read during setup, so the page hydrates straight into the stored value — no flash. Any other storage (`localStorage`, `sessionStorage`, `cookieStorage()`, a custom one) is applied **after mount** while the page hydrates: the page first shows what the server rendered, then switches to the stored value without a hydration mismatch. On a prerendered page (`nuxi generate`) the server never saw the visitor's cookie, so `useCookieStorage()` is applied after mount there too. A page served from a shared cache (`swr`, `isr`) was rendered for someone else: the visitor's own cookie is applied after mount there too, without a mismatch, so they see the cached value for a moment first. After hydration (client-side navigation, client-only pages) storage is read immediately. Pass `hydrate: 'immediate'` or `'mounted'` to choose yourself.

## Cross-framework interop

The persisted format is shared across the whole family ([React](../react), [Vue](../vue), [Solid](../solid), [Svelte](../svelte), [vanilla](../core) and this module): plain JSON without TTL/version, the `{ "__vss": 1, "value": "…", "expires": …, "v": … }` envelope otherwise, locked by byte-level fixture tests shared by all of them. A React app and a Nuxt app on the same origin can share persisted state, TTLs and versions out of the box, in both directions, and cookies written by `useCookieStorage()` read the same with `readSmartCookie` anywhere.

## Why the alias?

Nuxt already ships its own `useState` — a *server-side, payload-shared* state primitive. This module deliberately auto-imports the composable as **`useSmartState`** so the two never collide:

| | Nuxt `useState` | `useSmartState` |
| --- | --- | --- |
| Shared server → client via payload | ✅ | ✅ |
| One state per key across components | ✅ | ✅ |
| Persisted across sessions (storage, cookies) | ❌ | ✅ |
| Schema validation, versioned migrations | ❌ | ✅ |
| Cross-tab sync, TTL, debounced writes | ❌ | ✅ |

Reach for Nuxt's `useState` for purely per-request server state; reach for `useSmartState` when the value also belongs to the browser.

## Migrating from `nuxt-smart-state`

`nuxt-smart-state` is this module under its old name. Its last release, 0.5.0, re-exports `@smart-state/nuxt`, so nothing breaks; to move:

```bash
npm uninstall nuxt-smart-state
npm install @smart-state/nuxt
```

```diff
 export default defineNuxtConfig({
-  modules: ['nuxt-smart-state'],
+  modules: ['@smart-state/nuxt'],
   smartState: { /* unchanged */ }
 })
```

Auto-imports, options and stored data are the same. If you imported from `vue-smart-state` directly, import from `@smart-state/vue`. The full guide: [MIGRATING.md](../../MIGRATING.md).

## Development

In the [monorepo](https://github.com/LuigiDavideMicca/smart-state), with Bun ≥ 1.4.5. This package keeps TypeScript 6, which `@nuxt/module-builder` needs:

```bash
bun install
bun run --filter @smart-state/nuxt test
bun run --filter @smart-state/nuxt build
```

## Background

The composable this module wraps, and the trade-offs behind it: [Persistent state in Vue 3 without Pinia](https://luigimicca.com/en/blog/persistent-state-in-vue-3-without-pinia).

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
