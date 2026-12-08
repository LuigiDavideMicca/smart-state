# nuxt-smart-state

Nuxt 3/4 module for [`vue-smart-state`](https://github.com/LuigiDavideMicca/vue-smart-state): an auto-imported, SSR-safe `useSmartState` composable with persistence, cookie storage without hydration flash, schema validation (Standard Schema: Zod 4, Valibot, ArkType…), versioned migrations, cross-tab sync, TTL expiry and debounced writes. No configuration needed; app-wide defaults go in `nuxt.config`.

[![npm](https://img.shields.io/npm/v/nuxt-smart-state)](https://www.npmjs.com/package/nuxt-smart-state)
[![license](https://img.shields.io/npm/l/nuxt-smart-state)](./LICENSE)

**Docs and live demos: [nuxt-smart-state.luigimicca.com](https://nuxt-smart-state.luigimicca.com)** — see the theme read from a cookie before the first byte, and try tab sync and TTL in your browser.

## Installation

```bash
npm install nuxt-smart-state
# or: pnpm add / bun add / yarn add
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-smart-state']
})
```

Works with Nuxt 3.15+ and Nuxt 4, on Nitro 2 and Nitro 3. It brings in `vue-smart-state` 0.4 as its only runtime dependency besides `@nuxt/kit` (no `h3`: it uses the request event Nuxt hands it). No configuration needed; the options below are optional.

## Module options

Defaults shared by the whole app go in `nuxt.config`, under `smartState`. A call's own options always win.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-smart-state'],
  smartState: {
    // defaults for every useSmartState call
    defaults: { persist: true, syncTabs: 'broadcast', writeDebounce: 200 },
    // defaults for every useCookieStorage()
    cookie: { days: 30, sameSite: 'strict', secure: false }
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
- `cookie` takes the `useCookieStorage()` options: `days`, `path`, `domain`, `sameSite`, `secure`.

The options travel in the public runtime config, so an environment variable can change them per deploy, for the keys set in `nuxt.config`: with `secure: false` above, `NUXT_PUBLIC_SMART_STATE_COOKIE_SECURE=true` turns on secure cookies in production only.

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
- **On the client** it is vue-smart-state's `cookieStorage()` over `document.cookie`, so it keeps working after the component that created it is gone (a debounced write still lands after navigating away).

It takes the same options as `cookieStorage` (`days`, `path`, `domain`, `sameSite`, `secure`; `domain: '.example.com'` shares the cookie with subdomains) and writes the same format — cookie name and value both `encodeURIComponent`-encoded — so either can read what the other wrote.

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

Every [`vue-smart-state` option](https://github.com/LuigiDavideMicca/vue-smart-state#options) passes straight through: `persist`, `storageType`, `storage`, `ttl`, `writeDebounce`, `serializer`, `schema`, `parse`, `version`, `migrate`, `mergeDefaults`, `syncTabs` (incl. `'broadcast'`), `shallow`, `deepWatch`, `hydrate`, `onError`. `storageKey` is a plain string here, since it also keys the payload and the shared state (vue-smart-state's ref/getter keys are not supported). The third tuple element holds the controls:

- `reset()` — back to the **initial value** you passed (persisted too),
- `clear()` — removes the stored entry and goes back to the initial value,
- `flush()` — writes a pending debounced value now.

A value that expires (`ttl`) or is removed in another tab also falls back to the initial value — never to the value the server sent.

The `StorageLike`, `StandardSchemaV1`, `UseSmartStateOptions`, `CookieStorageOptions`, `SetState` and `UseStateControls` types are auto-imported too.

### One state per key

Like Nuxt's `useState`, every `useSmartState` call with the same key (`payloadKey`, or `storageKey` when there is none) gets the same state on the server and on the client: two components using `theme` see each other's changes, and a component mounted later sees the current value. The first call creates the state, so its initial value and options apply; later calls with the same key reuse it. Give every call for one key the same options: on the server each call writes through its own storage options, so differing ones disagree between server and client. The shared state is released when the last component using it unmounts — its value stays in the payload and in storage for the next one — so dynamic keys (`'post-' + id`) do not pile up. With `payloadKey: false` each call gets its own instance (instances persisting under the same storage and key still stay in sync, through vue-smart-state).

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

### Setting state on the server

On the server, `setState`, `state.value = …`, `reset()` and `clear()` write through the storage right away — with `useCookieStorage()` that is a `Set-Cookie` on the response, in the same format the client writes (including the TTL/version envelope). Mutating a nested property (`state.value.compact = true`) changes the rendered value but is not persisted on the server: assign a new value instead. `syncTabs` and `writeDebounce` are ignored on the server, so no `BroadcastChannel` or timer outlives a request (and `nuxi generate` exits when it is done).

### Hydration

The first client render has to match the server's HTML. Storage the server can read (`useCookieStorage()`) is read during setup, so the page hydrates straight into the stored value — no flash. Any other storage (`localStorage`, `sessionStorage`, `cookieStorage()`, a custom one) is applied **after mount** while the page hydrates: the page first shows what the server rendered, then switches to the stored value without a hydration mismatch. On a prerendered page (`nuxi generate`) the server never saw the visitor's cookie, so `useCookieStorage()` is applied after mount there too. A page served from a shared cache (ISR, a CDN) was also rendered for someone else: keep per-visitor cookie state out of cached routes, or pass `hydrate: 'mounted'`. After hydration (client-side navigation, client-only pages) storage is read immediately. Pass `hydrate: 'immediate'` or `'mounted'` to choose yourself.

## Cross-framework interop

The persisted format is shared across the whole family — [`smart-state`](https://github.com/LuigiDavideMicca/smart-state) (React), [`vue-smart-state`](https://github.com/LuigiDavideMicca/vue-smart-state) and this module: plain JSON without TTL/version, the `{ "__vss": 1, "value": "…", "expires": …, "v": … }` envelope otherwise. A React app and a Nuxt app on the same origin can share persisted state, TTLs and versions out of the box, in both directions.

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

## Development

```bash
bun install && bun run test    # or: npm / pnpm / yarn
bun run typecheck
bun run build
```

## Background

The composable this module wraps, and the trade-offs behind it: [Persistent state in Vue 3 without Pinia](https://luigimicca.com/en/blog/persistent-state-in-vue-3-without-pinia).

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
