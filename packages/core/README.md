# @smart-state/core

The framework-free heart of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): state that **remembers**. Persistent (localStorage, sessionStorage, cookies or your own storage), shared by key, synced across tabs, with TTL expiry, versioned migrations, Standard Schema validation and debounced writes. Zero dependencies, no framework, no `'use client'`: safe on the server. **~4.6 kB** min+gzip for its main entry; IndexedDB, serializers, encryption and devtools are opt-in entries of 0.4–0.7 kB.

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
| `flush()` | Write a pending debounced value now. |
| `destroy()` | Let go: remove its listeners, flush a pending write, free the key if nothing else uses it. |
| `initial` | The initial value (a lazy initializer has run). |

## One store per key

Every `createSmartState`, React `useSmartState`, Solid `createSmartState` and Svelte `smartState` persisting under the same key (and storage) in one page is **one store**: they see each other's writes at once, with no provider.

A state made with `createSmartState` stays alive until you call `destroy()`: debounced writes, the TTL and tab sync all work whether or not anything subscribes. `destroy()` flushes a pending write and lets go of the key; once nothing else uses it, it is freed from memory, so ever-changing keys (`draft-${id}`) do not pile up. A destroyed state can still be read and set; it then reads and writes storage directly.

A Vue `useState` on the same key is told about every write too, in both directions.

## By key, from anywhere

```ts
import { clearSmartState, getSmartState, resetSmartState, setSmartState, subscribeSmartState } from '@smart-state/core'

setSmartState('theme', 'dark')
clearSmartState('token') // on logout: entry removed, every user back to its initial value
const stop = subscribeSmartState<'light' | 'dark'>('theme', (theme) => console.log(theme))
```

They address a key a store has used (the options are remembered after it was freed). Before that, `getSmartState` returns `undefined` and the setters do nothing; on the server too.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist the value (requires `storageKey`, enforced by the types). |
| `storageKey` | `string` | — | Storage key; also the sharing key. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `AsyncStorageLike` | — | Custom storage, sync or async (`cookieStorage()`, `indexedDBStorage()`, memory…); wins over `storageType`. |
| `partialize` | `(value) => Partial<T>` | — | Persist only part of the value; merged over the initial value when read back. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | Follow other tabs: the `storage` event, or a BroadcastChannel (`vss:<key>`, `vss:session:<key>`). |
| `ttl` | `number` | — | Milliseconds a value stays fresh after its last write; then back to the initial value, in memory too. |
| `writeDebounce` | `number` | — | Debounce storage writes; flushed on page hide, when the last listener leaves, and by `flush()`. |
| `serializer` | `{ read, write }` | JSON | For values JSON cannot hold (Set, Map, Date…). |
| `schema` | `StandardSchemaV1<unknown, T>` | — | Zod 4, Valibot, ArkType…: invalid stored data falls back to the initial value. |
| `parse` | `(value: unknown) => T` | — | Validate by hand: return the value or throw. `schema` wins. |
| `version` / `migrate` | `number` / `(value, fromVersion) => T \| undefined` | — | Upgrade values stored by older releases; a newer version is never downgraded. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Fill new fields of stored objects from the initial value. |
| `onError` | `(error, context) => void` | `console.warn` | Read, write and sync failures. |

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

`bindSmartState` is `createSmartState` alive only while something subscribes (what the Solid and Svelte bindings use, so a key nobody reads is freed); `smartStore`, `localStore`, `releaseStore`, `watchSmartState` and `peekSmartState` are the low-level store API the React binding is built on; `decodeStored`, `encodeEnvelope`, `joinChannel`, `peersOf` and `listenToStorage` are what the Vue binding uses. Read [the React binding](../react/src/index.ts) (about 100 lines) to see them at work.

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
