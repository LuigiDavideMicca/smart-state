# @smart-state/vue

A type-safe, reactive, persistent and cross-tab synced `useState` composable for Vue 3, derived from React's `useState` and grown up for real apps: TTL expiry, versioned migrations, schema validation, custom storage (cookies included, readable on the server), a reactive storage key, SSR safety, zero third-party dependencies and 5.1 kB min+gzip (engine included), or 3.6 kB from the [lite entry](#lite).

[![npm](https://img.shields.io/npm/v/@smart-state/vue)](https://www.npmjs.com/package/@smart-state/vue)
[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@smart-state/vue)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com/vue](https://smart-state.luigimicca.com/vue)**: try persistence, tab sync, TTL, migrations and a reactive key in your browser.

Part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): one stored format for React, Vue, [Nuxt](../nuxt), Solid, Svelte and plain TypeScript. **Coming from `vue-smart-state`?** It is this package, renamed: see [Migrating](#migrating-from-vue-smart-state).

If you searched for *"React useState for Vue"*, *"Vue localStorage composable"*, *"Vue persistent state with expiry"* or *"sync Vue state across tabs"*, this is that package, in one call.

## Why

Vue gives you `ref`. Real apps also need the boring parts around it: persisting to storage, restoring on load, staying in sync across tabs, expiring stale values, migrating old shapes, validating what comes back, surviving SSR. `@smart-state/vue` packs all of that behind one call, with full TypeScript inference.

## Installation

```bash
npm install @smart-state/vue
# or: pnpm add / bun add / yarn add
```

Requires Vue `>= 3.3`.

## Quick start

```ts
import { useState } from '@smart-state/vue'

const [counter, setCounter] = useState(0)

setCounter(5)
setCounter((current) => current + 1) // functional updater, React-style
```

`counter` is a regular Vue `Ref` — use it in templates and computeds as usual. The initial value can be a function, called once: `useState(() => load())`. `useSmartState` is the same function under the family's name, for files where `useState` is already something else.

## Persistence

```ts
const [user, setUser] = useState({ name: 'Alice' }, {
  persist: true,
  storageKey: 'user',
  storageType: 'local' // 'local' (default) or 'session'
})
```

The value is restored from storage on load and written back on every change. Plain values written by older versions of this library keep working.

### With an expiry (TTL)

```ts
const [token, setToken] = useState('', {
  persist: true,
  storageKey: 'auth-token',
  ttl: 15 * 60 * 1000 // 15 minutes: expired values fall back to the initial one
})
```

The TTL counts from the last write: every change renews it. Once it elapses the state goes back to the initial value in open tabs too, on time, and the expired entry is deleted from storage; `onExpire` is called when that happens — an expired token is neither kept on screen nor left in storage. A renewal written meanwhile by another tab or instance is picked up instead.

### With a custom serializer

```ts
const [tags, setTags] = useState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (value) => JSON.stringify([...value])
  }
})
```

`write` must be deterministic — the same value always gives the same string. That is how a value arriving from another tab is recognised and not written back.

## Validation

Storage is user-editable — treat what comes back as untrusted. Pass any [Standard Schema](https://standardschema.dev) v1 schema (Zod 4, Valibot, ArkType, …) and invalid data falls back to the initial value, exactly like corrupt data would:

```ts
import { z } from 'zod'

const Prefs = z.object({ theme: z.enum(['light', 'dark']), fontSize: z.number() })

type Prefs = z.infer<typeof Prefs>

const [prefs, setPrefs] = useState<Prefs>({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  schema: Prefs
})
```

The state type comes from the type parameter (or the initial value); the schema has to produce that type, so a mismatch between the two is a compile error. Annotate it as above when the initial value is wider than the schema — a plain `'light'` literal would let `setPrefs({ theme: 'nope' })` compile.

The schema runs on hydration and on values arriving from other tabs. An async schema is supported as well: the stored value arrives once it has settled. No schema library? A plain guard works too:

```ts
const [count] = useState(0, {
  persist: true,
  storageKey: 'count',
  parse: (value) => {
    if (typeof value !== 'number') throw new Error('expected a number')
    return value
  }
})
```

When both are given, `schema` wins and `parse` is ignored.

Rejected data is reported to `onError` either way — a throwing `parse` with its own error, a schema with an `Error` listing the issues' messages — in the `'read'` context when hydrating from storage and `'sync'` for a value from another tab. The state falls back to the initial value.

## Versioned migrations

Shipped a new shape for a persisted value? Bump `version` and migrate old data instead of breaking on it:

```ts
const [settings, setSettings] = useState({ theme: 'light', locale: 'en' }, {
  persist: true,
  storageKey: 'settings',
  version: 2,
  migrate: (value, fromVersion) => {
    if (fromVersion === 0) return { theme: value as string, locale: 'en' } // pre-envelope
    if (fromVersion === 1) return { ...(value as { theme: string }), locale: 'en' }
    return undefined // unknown: discard and start fresh
  }
})
```

Values persisted before versioning existed are handed to `migrate` as version `0`. Without a `migrate` function, outdated values are discarded. Migration runs before validation, so your schema only ever sees the current shape. A migrated value is written back once, in the browser, with the current version (and its original expiry), so the next load reads it directly instead of migrating it again.

A value stored with a version **newer** than the app's — left by a later release after a rollback — is never handed to `migrate`, which only knows older shapes: the state starts from the initial value, the error is reported to `onError`, and the stored data stays untouched until the user sets a new value. `readSmartCookie` returns `undefined` for it.

With several versions behind you, `migrations()` runs one step per version, in order: `migrate: migrations({ 2: (old) => …, 3: (old) => … })`.

## Merging with defaults

Added a new field to a persisted object? `mergeDefaults` fills the gaps in old data:

```ts
const [prefs] = useState({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true // shallow: { ...defaults, ...stored }
})
```

The merge is **shallow** and only happens when both the stored and the initial value are plain objects. Nested objects? Pass `mergeDeep`, exported here. Anything else? Pass a function, `(stored, defaults) => merged`. It runs after `parse`/`schema`/`migrate`.

## Persisting part of a value

```ts
import { omit, useState } from '@smart-state/vue'

const [account] = useState({ user: { name: '', token: '' }, theme: 'light' }, {
  persist: true,
  storageKey: 'account',
  partialize: omit('user.token') // or pick('theme', 'user.name'), or a function
})
```

What was left out comes back from the initial value.

## Custom storage & cookies

Anything with `getItem`/`setItem`/`removeItem`, sync or async, works as a backend via the `storage` option — it takes precedence over `storageType`:

```ts
import { useState, cookieStorage } from '@smart-state/vue'

const [theme, setTheme] = useState('light', {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage({ days: 365, sameSite: 'lax' }) // path, domain, secure too
})
```

Create a custom storage once, in a module, and pass the same object everywhere: the object, or its `name` if it has one, says which storage a state lives in.

Cookie options: `days` (365), `maxAge` in seconds (wins over `days`), `partitioned` (for a cookie in a cross-site iframe), `path` (`/`), `domain` (the current host), `sameSite` (`'lax'`) and `secure` (always on with `sameSite: 'none'`). `cookieStorage()` can be written inline: the same options return the same object. Share a value with your subdomains by setting `domain`:

```ts
const [consent, setConsent] = useState(false, {
  persist: true,
  storageKey: 'cookie-consent',
  storage: cookieStorage({ domain: '.example.com' }) // app.example.com and www.example.com alike
})
```

`cookieStorage()` is SSR-safe: on the server `getItem` returns `null` and writes are no-ops. A value over the browser's 4 KB cookie limit, which the browser would drop without a word, throws instead, so it reaches `onError` (the state keeps it in memory). TTL, versioning and validation all work the same on top of it.

### SSR without the flash (Nuxt recipe)

In Nuxt, [`@smart-state/nuxt`](../nuxt) does all of this for you (`useCookieStorage`, the payload, hydration). By hand: cookies travel with the request, so the server can render the *persisted* value instead of the initial one, with no flash on hydration:

```ts
// composables/useTheme.ts
import { useState as useSmartState, cookieStorage } from '@smart-state/vue'

export const useTheme = () => {
  // Server & client both start from the cookie Nuxt already parsed for us.
  const initial = useCookie<'light' | 'dark'>('theme').value ?? 'light'
  return useSmartState(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage()
  })
}
```

Plain Vue SSR works the same way: read the cookie from the incoming request on the server with `readSmartCookie`, pass it as the initial value, and let `cookieStorage()` take over on the client:

```ts
import { useState, cookieStorage, readSmartCookie } from '@smart-state/vue'

// server: cookieHeader is the request's `Cookie` header (req.headers.cookie);
// client: pass document.cookie, or skip it and let storage hydrate
const theme = readSmartCookie<'light' | 'dark'>(cookieHeader, 'theme') ?? 'light'

const [state, setTheme] = useState(theme, {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage()
})
```

`readSmartCookie(cookieHeader, key, options?)` URI-decodes the cookie, understands the TTL/version envelope and runs the same `serializer`, `version`/`migrate` and `schema`/`parse` options as `useState` — pass the ones the state uses. It returns `undefined` when the cookie is missing, expired or invalid, and never throws.

## Cross-tab sync

```ts
interface Item { id: number; qty: number }

const [cart, setCart] = useState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: true
})
```

Changes in one tab appear in every other tab via the `storage` event. If another tab removes the key — or clears its storage — the state falls back to the initial value and stays removed. Listeners registered inside a component are removed with it; at module level (global stores) they live for the session — on purpose.

Within one tab, every `useState` persisting under the same storage and key stays in sync on its own, with or without `syncTabs`: two components reading `cart` see the same cart.

> Annotate empty arrays and objects (`useState<Item[]>([])`): TypeScript infers `never[]` from a bare `[]`.

### BroadcastChannel

`storage` events only fire for `localStorage` writes. `syncTabs: 'broadcast'` syncs through a `BroadcastChannel` named `vss:<storageKey>` instead — it works with any storage backend (cookies included) and delivers the exact written payload. A storage with a `name` has its own channel, `vss:<name>:<storageKey>` (`vss:cookie:<storageKey>` for cookies). On sessionStorage the channel is `vss:session:<storageKey>`, so it never mixes with the same key on localStorage, and a value received from another tab is stored in this tab's sessionStorage too, so a reload keeps it:

```ts
const [cart, setCart] = useState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: 'broadcast'
})
```

Every instance of a key in a tab shares one channel, closed when the last component using it is unmounted. Where `BroadcastChannel` doesn't exist, it silently falls back to `storage` events. `syncTabs: 'storage'` is an explicit alias for `true`.

## Reset and clear

The third element of the tuple gives you the controls. Besides these three it has `hydrated()`, `onHydrated()`, `whenHydrated()`, `rehydrate()` and `persistent()` (is what I set being kept?); `hydrated()` and `persistent()` are reactive.

```ts
const [filters, setFilters, { reset, clear, flush }] = useState(defaultFilters, {
  persist: true,
  storageKey: 'filters'
})

reset() // back to the initial value (and persists it)
clear() // removes the storage entry and restores the initial value
flush() // writes a pending debounced value right now
```

The initial value is copied, never shared: editing the state deeply leaves `defaultFilters` untouched, so `reset()` always goes back to the real defaults, and two stores built from one constant stay independent. Plain objects and arrays are copied at any depth; class instances, functions and `markRaw` objects are kept as they are.

Setting `undefined` removes the entry instead of storing it: instances in the same tab see `undefined` too, other tabs see the initial value, as a reload would. Values JSON cannot represent — `Date`, `Map`, `Set`, `NaN` — need a custom `serializer`.

## SSR

On the server (Nuxt, SSG builds) storage, window listeners and cross-tab channels are skipped, and the state starts from the initial value. Two things are yours to decide:

**Hydration.** The server cannot see `localStorage`, so it renders the initial value. By default (`hydrate: 'auto'`) a component that hydrates server HTML starts from the initial value and switches to the stored one right after mount, without a mismatch; anywhere else storage is read during setup, so a client-only app never flashes. `'immediate'` always reads during setup and `'mounted'` always after mount. In a hydrating component, set the state from `onMounted`, not from `setup()`: the stored value is read at mount and replaces a value set during setup (a warning says so), so that a stored value is never overwritten before it was read. For values the server must render correctly from the first byte, store them in a cookie and pass the server-read value as the initial value (see the cookie recipe above).

**Isolation.** State created inside `setup()` belongs to one component instance, hence to one request. A store created at module level is one object shared by every request the server handles — fine in the browser, a data leak on the server. Keep per-user state inside `setup()` (or a Pinia/Nuxt per-request store) in server-rendered apps.

## A key that changes

`storageKey` also takes a ref, a computed or a getter — say, state stored per user or per document:

```ts
const props = defineProps<{ docId: string }>()

const [draft, setDraft] = useState('', {
  persist: true,
  storageKey: () => `draft:${props.docId}`
})
```

The key may start empty: the state persists once it has one. When the key changes, a pending (debounced) write is flushed to the old key first, and the state lets go of it — its same-tab instances, `syncTabs` listener or channel and TTL timer. The state then reads the new key, or starts from the initial value when nothing is stored there, and from then on persists and syncs under the new key only. An empty key pauses persistence until a key is set again. Options typed as `UseStateOptions<T>` (a plain string key) keep working as before; `UseStateReactiveOptions<T>` is the type with the reactive key.

## Options

| Option        | Type                                        | Default        | Description                                                             |
| ------------- | ------------------------------------------- | -------------- | ----------------------------------------------------------------------- |
| `shallow`     | `boolean`                                   | `false`        | Use `shallowRef` instead of a deep `ref`.                               |
| `persist`     | `boolean`                                   | `false`        | Persist to web storage (requires `storageKey`).                         |
| `storageKey`  | `string \| Ref<string> \| () => string`     | `''`           | Storage key; a ref or getter follows a changing key.                    |
| `storageType` | `'local' \| 'session'`                      | `'local'`      | Which storage to use. On `'session'`, cross-tab sync needs `syncTabs: 'broadcast'`. |
| `storage`     | `AsyncStorageLike`                          | —              | Custom storage, sync or async (e.g. `cookieStorage()`); wins over `storageType`. |
| `deepWatch`   | `boolean`                                   | `false`        | Persist nested mutations too, including one made just before unmount.  |
| `syncTabs`    | `boolean \| 'storage' \| 'broadcast'`       | `false`        | Sync across tabs via `storage` events or a `BroadcastChannel`.          |
| `ttl`         | `number`                                    | —              | Milliseconds a persisted value stays fresh.                             |
| `onExpire`    | `() => void`                                | —              | Called when the value expires.                                          |
| `writeDebounce` | `number`, or `throttle(ms)`               | —              | Debounce (`0`: once per tick) or throttle storage writes; pending writes flush on unmount and when the page is hidden or closed. |
| `hydrate`     | `'auto' \| 'immediate' \| 'mounted'`        | `'auto'`       | When storage is read: after mount while hydrating server HTML, always during setup, or always after mount. |
| `partialize`  | `(value) => Partial<T>`                     | —              | Persist only part of the value: `pick()`, `omit()` or a function.       |
| `serializer`  | `{ read(raw): T; write(value): string }`    | JSON           | Custom (de)serialization, sync or async.                                               |
| `schema`      | `StandardSchemaV1<unknown, T>`              | —              | Standard Schema (Zod 4, Valibot, ArkType…) validating restored data.    |
| `parse`       | `(value: unknown) => T`                     | —              | Manual validation: return the value or throw. Ignored when `schema` is set. |
| `version`     | `number`                                    | —              | Schema version of the persisted value.                                  |
| `migrate`     | `(value, fromVersion) => T \| undefined`    | —              | Upgrade older persisted values; `undefined` discards them. `migrations()` builds one from steps. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T`      | `false`        | Shallow-merge stored plain objects over the defaults, or custom merge.  |
| `onError`     | `(error, context) => void`                  | `console.warn` | Called on read/write/sync failures (e.g. quota exceeded).               |

## Debounced writes

Persisting a text input? Don't hammer storage on every keystroke:

```ts
const [draft, setDraft] = useState('', {
  persist: true,
  storageKey: 'message-draft',
  writeDebounce: 300 // ms
})
```

A pending write is flushed when the component unmounts and when the page is hidden or closed, so the last keystroke is not lost with the tab. Everything using the key in this tab sees each change at once; other tabs follow the write. `writeDebounce: throttle(500)` writes at once and then at most every 500 ms, for changes that come without a pause.

## How it compares

| Capability                          | `@smart-state/vue` | `@vueuse/core` `useStorage` | `pinia-plugin-persistedstate` |
| ----------------------------------- | :---------------: | :-------------------------: | :---------------------------: |
| Bundle size (min+gzip)              | 5.1 kB (3.6 kB lite), 0 deps | tree-shakeable, part of a large suite | small, requires Pinia |
| React-style tuple + functional updater | ✅             | ❌ (single ref)             | ❌ (store plugin)             |
| TTL / expiry of persisted values    | ✅                | ❌                          | ❌                            |
| Versioned migrations                | ✅                | ❌                          | ❌                            |
| Schema validation (Standard Schema) | ✅                | ❌                          | ❌                            |
| Integrated debounced writes         | ✅ (unmount flush) | via extra composable       | ❌                            |
| Cross-tab sync                      | ✅ storage + BroadcastChannel | ✅ storage events | ❌                            |
| Custom storage backend              | ✅                | ✅                          | ✅                            |
| Custom serializers                  | ✅                | ✅                          | ✅                            |
| Cookie storage / SSR no-flash recipe | ✅ `cookieStorage()` | ❌ in core (Nuxt `useCookie` separately) | ✅ via its Nuxt module |
| `mergeDefaults`                     | ✅                | ✅                          | ❌ (hydration hooks instead)  |

`@vueuse/core` is a great toolbelt and `pinia-plugin-persistedstate` is the natural pick when your state already lives in Pinia stores. `@smart-state/vue`'s edge is the combination: TTL, migrations, validation and debounced writes behind one React-style call, tiny and typed.

## Cross-framework interop

Every package of the family shares one persisted format: plain JSON when no TTL/version is set, and the envelope `{ "__vss": 1, "value": "...", "expires": …, "v": … }` otherwise, locked by byte-level fixture tests shared by all of them. A React, Solid or Svelte widget and a Vue app on the same origin (say, during an incremental migration) share persisted state, TTLs and versions out of the box, in both directions, across tabs (`syncTabs`) and live in one page, where a key is one store whatever the framework.

Differences from the React binding that are on purpose: the state is a Vue `Ref` you can also assign and mutate (`deepWatch` persists nested edits), the storage key can be reactive, and `hydrate` lets you choose when storage is read.

## By key, slices and status

```ts
import { clearSmartState, setSmartState, useSmartHydrated, useSmartSelector } from '@smart-state/vue'

const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0) // a read-only ref
const ready = useSmartHydrated('cart') // false until the stored value has been read

setSmartState('theme', 'dark') // from anywhere in the browser: a router guard, an API client
clearSmartState('token')
```

`getSmartState`, `resetSmartState` and `subscribeSmartState` complete the set. They address a key a state has used. A selector that builds an object or an array wants `shallowEqual` as its third argument. When one key lives in two storages, the last argument says which: `{ storageType: 'session' }` or `{ storage }`.

Also exported: `loadSmartState` and `declareSmartState` (a key without a component), `clearSmartStates` and `smartStateKeys` (every key), `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`, workers](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`.

## Lite

`@smart-state/vue/lite` has the same functions on an engine about a third smaller: a value, a synchronous storage, a serializer and `syncTabs` over the `storage` event. It has no `ttl`, versions, validation, debounce, `partialize`, `BroadcastChannel` or async storage: those options are ignored, with a warning in development. If anything on the page uses a main entry, the full engine serves every state. [More](https://smart-state.luigimicca.com/docs/lite).

## Opt-in entries of the core

`@smart-state/core/url` ([state in the URL](https://smart-state.luigimicca.com/docs/url-state)), `/history` ([undo and redo](https://smart-state.luigimicca.com/docs/history)), `/idb` ([IndexedDB](https://smart-state.luigimicca.com/docs/async-storage)), `/serializers`, `/compress`, `/crypto` and `/devtools` work with this package as they are.

## As a plugin

```ts
import { SmartStatePlugin } from '@smart-state/vue'
import { createApp } from 'vue'

const app = createApp(App)
app.use(SmartStatePlugin)
```

Components can then call `this.$useSmartState(...)` (Options API). With `<script setup>`, importing `useState` directly is the recommended path.

## Moving from 1.0 to 1.1

`useState` now calls a function given as the initial value, and each custom storage keeps its own state. The list is in [moving to 1.1](https://smart-state.luigimicca.com/docs/migrate-1.1).

## Migrating from `vue-smart-state`

`vue-smart-state` is this package under its old name. Its last release, 0.5.0, re-exports `@smart-state/vue`, so nothing breaks; to move:

```bash
npm uninstall vue-smart-state
npm install @smart-state/vue
```

Then replace `from 'vue-smart-state'` with `from '@smart-state/vue'`. The API, the options and the stored data are the same. Log messages now start with `[smart-state]`. The full guide: [MIGRATING.md](../../MIGRATING.md).

## Development

In the [monorepo](https://github.com/LuigiDavideMicca/smart-state), with Bun ≥ 1.4.5:

```bash
bun install
bun run --filter @smart-state/vue test
bun run typecheck && bun run build
```

## Background

Why persistence rarely needs a store, and the plumbing a hand-rolled version has to get right: [Persistent state in Vue 3 without Pinia](https://luigimicca.com/en/blog/persistent-state-in-vue-3-without-pinia).

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
