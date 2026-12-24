# @smart-state/core

The framework-free heart of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): state that **remembers**. Persistent (localStorage, sessionStorage, cookies or your own storage), shared by key, synced across tabs, with TTL expiry, versioned migrations, Standard Schema validation and debounced writes. Zero dependencies, no framework, no `'use client'`: safe on the server. **4.2 kB** min+gzip for `createSmartState`, 2.7 kB from the [lite entry](#lite).

[![npm](https://img.shields.io/npm/v/@smart-state/core)](https://www.npmjs.com/package/@smart-state/core)
[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@smart-state/core)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com/vanilla](https://smart-state.luigimicca.com/vanilla)**

Using a framework? Install its binding instead; it brings this package along: [`@smart-state/react`](../react), [`@smart-state/vue`](../vue), [`@smart-state/nuxt`](../nuxt), [`@smart-state/solid`](../solid), [`@smart-state/svelte`](../svelte). Use the core directly for plain TypeScript, web components, a framework without a binding, or code that runs outside your components (an API client, a router guard).

## Installation

```bash
npm install @smart-state/core
# or: pnpm add / bun add / yarn add
```

## Quick start

```ts
import { createSmartState } from '@smart-state/core'

const theme = createSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true
})

const stop = theme.subscribe((value) => {
  document.documentElement.dataset.theme = value
})

theme.set((current) => (current === 'light' ? 'dark' : 'light'))
theme.get() // 'dark', also after a reload, and in every other tab
```

`createSmartState(initial, options)` returns:

| Member | What it does |
| --- | --- |
| `get()` | The current value. |
| `set(next)` | Set a value, or update it from the current one (`set(n => n + 1)`). |
| `subscribe(listener)` | Call `listener(value)` on every change; returns the unsubscribe function. |
| `reset()` | Back to the initial value, persisted. |
| `clear()` | Remove the stored entry and go back to the initial value. |
| `select(selector, listener, isEqual?)` | Call `listener(slice)` when a slice changes. |
| `flush()` | Write a pending debounced value now; resolves once every write has landed. |
| `hydrated()` / `onHydrated(fn)` / `whenHydrated()` / `rehydrate()` | Whether the stored value has been read, a listener and a promise for it, and a fresh read. |
| `persistent()` | Whether what you set is being kept: `false` with blocked storage or after a failed write. |
| `destroy()` | Let go: remove its listeners, flush a pending write, free the key if nothing else uses it. |
| `initial` | The initial value (a lazy initializer has run). |

## One store per key

Every `createSmartState`, React `useSmartState`, Vue `useState`, Solid `createSmartState` and Svelte `smartState` persisting under the same key (and storage) in one page is **one store**: they see each other's writes at once, with no provider.

A state made with `createSmartState` stays alive until you call `destroy()`: debounced writes, the TTL and tab sync all work whether or not anything subscribes. `destroy()` flushes a pending write and lets go of the key; once nothing else uses it, it is freed from memory, so ever-changing keys (`draft-${id}`) do not pile up. A destroyed state can still be read and set; it then reads and writes storage directly.

Stores are per key *and* per storage. A custom storage is told apart by its object, or by its `name` if it has one: create it once and pass the same object everywhere. `cookieStorage()`, `indexedDBStorage()` and `urlStorage()` have a name, so calling them inline is fine.

## By key, from anywhere

```ts
import { clearSmartState, getSmartState, resetSmartState, setSmartState, subscribeSmartState } from '@smart-state/core'

setSmartState('theme', 'dark')
clearSmartState('token') // on logout: entry removed, every user back to its initial value
const stop = subscribeSmartState<'light' | 'dark'>('theme', (theme) => console.log(theme))
```

They address a key a store has used (the options are remembered after it has been freed). Before that, `getSmartState` returns `undefined` and the setters do nothing; on the server that is always so. `declareSmartState(initial, options)` makes a key known without a state, and `loadSmartState(key)` resolves with its value once storage has been read. When one key lives in two storages, the last argument says which: `getSmartState('draft', { storageType: 'session' })`.

Also exported: `loadSmartState` and `declareSmartState` (a key without a component), `clearSmartStates` and `smartStateKeys` (every key), `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`, workers](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist the value (requires `storageKey`, enforced by the types). |
| `storageKey` | `string` | — | Storage key; also the sharing key. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `AsyncStorageLike` | — | Custom storage, sync or async (`cookieStorage()`, `indexedDBStorage()`, `urlStorage()`, `memoryStorage()`…); wins over `storageType`. |
| `partialize` | `(value) => Partial<T>` | — | Persist only part of the value: `omit('user.token')`, `pick('theme')` or a function. Merged over the initial value when read back. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | Follow other tabs: the `storage` event, or a BroadcastChannel (`vss:<key>`, `vss:session:<key>`, `vss:<name>:<key>` for a named storage). |
| `ttl` | `number` | — | Milliseconds a value stays fresh after its last write; then back to the initial value, in memory too. |
| `onExpire` | `() => void` | — | Called when the value expires, in an open tab or found expired in storage. |
| `writeDebounce` | `number`, or `throttle(ms)` | — | Debounce storage writes (`0`: one write per tick), or throttle them; flushed on page hide, when the last listener leaves, and by `flush()`. |
| `serializer` | `{ read, write }` | JSON | For values JSON cannot hold (Set, Map, Date…). |
| `schema` | `StandardSchemaV1<unknown, T>` | — | Zod 4, Valibot, ArkType…: invalid stored data falls back to the initial value. |
| `parse` | `(value: unknown) => T` | — | Validate by hand: return the value or throw. `schema` wins. |
| `version` / `migrate` | `number` / `(value, fromVersion) => T \| undefined` | — | Upgrade values stored by older releases; a newer version is never downgraded. `migrations({ 2: …, 3: … })` builds one from steps. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Fill new fields of stored objects from the initial value; `mergeDeep` for nested ones. |
| `onError` | `(error, context) => void` | `console.warn` | Read, write and sync failures. |

## Lite

`@smart-state/core/lite` has the same `createSmartState` and by-key functions on an engine about a third smaller: a value, a synchronous storage, a serializer and `syncTabs` over the `storage` event. It has no `ttl`, versions, validation, debounce, `partialize`, `BroadcastChannel` or async storage: those options are ignored, with a warning in development. If anything on the page uses a main entry, the full engine serves every state. [More](https://smart-state.luigimicca.com/docs/lite).

## Opt-in entries

| Entry | What it adds |
| --- | --- |
| `/idb` | `indexedDBStorage()`, an async storage on IndexedDB. |
| `/url` | `urlStorage()`: a state in the query string or the hash. `readSmartUrl` reads it on the server, `bare` keeps strings readable, `urlChanged` tells it about a router. |
| `/history` | `withHistory(state)`: undo and redo. `keyedState(key)` for a state held by a framework. |
| `/serializers` | `richJson`: Date, Map, Set, BigInt. |
| `/compress` | `compressed()`: gzip for long values. |
| `/crypto` | `encrypted()`, with key rotation, and `deriveKey()`. |
| `/devtools` | `connectDevtools()`: Redux DevTools with time travel. |

```ts
import { bare, urlStorage } from '@smart-state/core/url'

const tab = createSmartState('all', { persist: true, storageKey: 'tab', storage: urlStorage(), serializer: bare })
tab.set('orders') // ?tab=orders
```

## Cookies and the server

```ts
import { cookieStorage, readSmartCookie } from '@smart-state/core'

// client: persisted in a cookie the server can read
const theme = createSmartState('light', { persist: true, storageKey: 'theme', storage: cookieStorage() })

// server: from the request's Cookie header, same decoding (ttl, version, migrate, schema)
const initial = readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ?? 'light'
```

On the server, `createSmartState` is a plain in-memory value that starts from the initial value, never touches storage and is never shared between requests.

## Typed keys

```ts
declare module '@smart-state/core' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined
readSmartCookie(cookie, 'theme') // 'light' | 'dark' | undefined
```

Every binding re-exports `SmartStateRegistry`: augment the package you import (`'@smart-state/react'`, `'@smart-state/solid'`…), it is the same interface.

## The stored format

Plain JSON without a TTL or a version; otherwise the envelope `{"__vss":1,"value":"<serialized>","expires":<ms>,"v":<version>}`, keys in that order. Every package of the family reads and writes exactly these bytes, locked by fixture tests shared by all of them, so a value written from React reads the same from Vue, Solid, Svelte or the server.

## For binding authors

What the bindings are built on is in `@smart-state/core/internal`. It is not covered by semver: it changes whenever they need it to.

- `useFull()` and `useLite()` install an engine. A binding calls one of them in each function that makes a state, so a bundle that only imports a type or a storage carries no engine.
- `smartStore` gives the shared store of a persisted state, and `localStore` a store of one user, in memory. The React and Vue bindings read and subscribe to these.
- `bindSmartState` is a `createSmartState` alive only while something subscribes: what Solid and Svelte use, so a key nobody reads is freed.
- `watchSmartState`, `peekSmartState` and `isHydrated` follow a key by name: the selectors and the hydration status are built on them.
- `decodeStored`, `encodeEnvelope`, `envelopeOf`, `isEnvelope` and `cookieValue` are the stored format, for code that reads or writes it on a server, as the Nuxt module does.

Read [the React hooks](https://github.com/LuigiDavideMicca/smart-state/blob/main/packages/react/src/hooks.ts), about 120 lines, to see them at work.

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
