---
title: API reference
description: "Everything @smart-state/svelte exports: smartState, SmartState, every option, the by-key functions, cookies and types."
group: Reference
order: 120
---

Everything `@smart-state/svelte` exports. The package is plain ESM JavaScript with types, built on `createSubscriber` from `svelte/reactivity`; it needs Svelte 5.7 or later and works in `.svelte` components, `.svelte.ts` modules, plain `.ts` files and on the server.

```bash
npm install @smart-state/svelte
```

## smartState

```ts
function smartState<T>(initialValue: T | (() => T), options?: SmartStateOptions<T>): SmartState<T>
```

Creates a state. `initialValue` is the value, or a function that returns it, called once. `options` are below; without them, the state is a value in memory, not persisted and not shared.

```svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: true })
</script>

<button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>
  {theme.current}
</button>
```

## The SmartState object

`smartState` returns an instance of the exported class `SmartState<T>`; `new SmartState(initialValue, options)` is the same thing.

| Member | |
| --- | --- |
| `current` | The value. Reading it in a template, a `$derived` or an `$effect` subscribes; assigning it sets the value. A function assigned is stored as a value, not called. |
| `initial` | The initial value, after a lazy initializer has run. Read-only. |
| `set(next)` | Sets a value, or updates from the current one when `next` is a function. The store contract's `set`. |
| `update(fn)` | Sets `fn(current)`. The store contract's `update`. |
| `subscribe(run)` | Calls `run(value)` at once and on every change; returns the unsubscribe function. The store contract's `subscribe`. |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending debounced value now; a no-op without one. |

`set`, `update`, `subscribe`, `reset`, `clear` and `flush` are bound: pass them as they are, `onclick={theme.reset}`.

A state listens while something reads it, through `.current` in a tracked place or through `subscribe`. When nothing does, a pending write is flushed and the key can be freed from memory; the next read starts again from storage. See [lifetime](/docs/runes#lifetime).

## Options

Without `persist`, only `onError` applies. With `persist: true`, `storageKey` is required and the rest become available.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist the value. Requires `storageKey`. |
| `storageKey` | `string` | | The storage key, and the key the value is [shared under](/docs/persistence#shared-by-key). |
| `storageType` | `'local' \| 'session'` | `'local'` | `localStorage` or `sessionStorage`. |
| `storage` | `StorageLike` | | A custom backend, such as `cookieStorage()`. Wins over `storageType`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync): `true` and `'storage'` use the `storage` event, `'broadcast'` a `BroadcastChannel`. |
| `ttl` | `number` (ms) | | [Expiry](/docs/ttl), counted from the last write. |
| `writeDebounce` | `number` (ms) | | [Debounced writes](/docs/debounce-and-flush). |
| `serializer` | `{ read, write }` | JSON | For values JSON cannot hold. |
| `schema` | `StandardSchemaV1<unknown, T>` | | [Validation](/docs/validation-and-migrations#standard-schema) of stored and synced values. Synchronous only. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validation with a function that returns the value or throws. |
| `version` | `number` | | The [version](/docs/validation-and-migrations#versions-and-migrations) of the stored shape. |
| `migrate` | `(value: unknown, fromVersion: number) => T \| undefined` | | Upgrades values of an older version; `undefined` discards them. |
| `mergeDefaults` | `boolean \| (stored: T, defaults: T) => T` | `false` | Merges a stored plain object over the initial one. |
| `onError` | `(error: unknown, context: 'read' \| 'write' \| 'sync') => void` | `console.warn` | Read, write and sync failures. |

## By-key functions

Re-exported from `@smart-state/core`. They address a key a state has used in this page, and do nothing on the server. See [by key, outside components](/docs/by-key).

```ts
function getSmartState<T>(storageKey: string): T | undefined
function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
function resetSmartState(storageKey: string): void
function clearSmartState(storageKey: string): void
function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void
```

With keys declared in `SmartStateRegistry`, each one has a typed overload that needs no generic: see [typed keys](/docs/typescript#typed-keys).

## cookieStorage

```ts
function cookieStorage(options?: CookieStorageOptions): StorageLike
```

A backend over `document.cookie`, which the server can read with `readSmartCookie`. Without a `document` it reads `null` and writes nothing. Calls with the same options return the same object.

| Option | Default | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `path` | `'/'` | The cookie's path. |
| `domain` | the current host | For example `.example.com`, to share it with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | The `Secure` attribute; always on with `sameSite: 'none'`. |

A value over the 4 KB cookie limit throws when written, so `onError` reports it instead of the browser dropping it. A cookie value that cannot be decoded reads as `null`.

## readSmartCookie

```ts
function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>,
): T | undefined
```

Reads a value written by `cookieStorage` from a raw `Cookie` header, on the server or anywhere else: `request.headers.get('cookie')` in a SvelteKit load or hook, `document.cookie` in the browser. It opens the ttl and version envelope and runs `serializer`, `version`, `migrate`, `schema` and `parse` from `options`. It returns `undefined` when the cookie is missing, expired or invalid. See [the cookie recipe](/docs/sveltekit#the-cookie-recipe).

## Types

| Type | |
| --- | --- |
| `SmartState<T>` | The class `smartState` returns. |
| `SmartStateOptions<T>` | `PersistOptions<T> \| EphemeralOptions`. |
| `PersistOptions<T>` | The options with `persist: true`. |
| `EphemeralOptions` | The options without persistence: `persist?: false` and `onError`. |
| `DecodeOptions<T>` | `serializer`, `parse`, `schema`, `version`, `migrate`: how a stored value is read, also by `readSmartCookie`. |
| `SetSmartState<T>` | The type of `set`: `(next: T \| ((current: T) => T)) => void`. |
| `SmartStateControls` | `{ reset, clear, flush }`. |
| `SmartStateRegistry` | The interface to augment for [typed keys](/docs/typescript#typed-keys). |
| `Serializer<T>` | `{ read: (raw: string) => T; write: (value: T) => string }`. |
| `StorageLike` | `{ getItem, setItem, removeItem }`, synchronous. |
| `CookieStorageOptions` | The options of `cookieStorage`. |
| `StandardSchemaV1`, `StandardSchemaResult` | The Standard Schema interface, carried in the package so it depends on no schema library. |

## The engine

`@smart-state/core` holds the store, the format and the channels; this package adds the Svelte object around it. The core's own API (`createSmartState` and the low-level functions for binding authors) is documented on the [family site](https://smart-state.luigimicca.com/docs/api/core).
