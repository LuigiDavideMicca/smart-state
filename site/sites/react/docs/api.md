---
title: API reference
description: Every export of @smart-state/react and @smart-state/react/server, every option and every type.
group: Reference
order: 120
---

Everything `@smart-state/react` exports, every option and every type. ESM and CommonJS, types included, React 18 or later.

## Entry points

| Entry | Directive | Exports |
| --- | --- | --- |
| `@smart-state/react` | `'use client'` | Everything below. |
| `@smart-state/react/lite` | `'use client'` | The hooks and the by-key functions on a [smaller engine](https://smart-state.luigimicca.com/docs/lite). |
| `@smart-state/react/server` | none | `readSmartCookie`, `readSmartCookieAsync`, `cookieStorage`, `configureSmartState` and the types `CookieStorageOptions`, `DecodeOptions`, `Serializer`, `SmartStateRegistry`, `StandardSchemaResult`, `StandardSchemaV1`, `StorageLike`. No React. |

In a React Server Component, import from `/server`; see [Next.js](/docs/nextjs#two-entries).

## Functions

| Export | Kind |
| --- | --- |
| [`useSmartState`](#usesmartstate) | Hook |
| [`useSmartSelector`](#usesmartselector) | Hook |
| [`useSmartHydrated`](#usesmarthydrated) | Hook |
| [`getSmartState`](#getsmartstate) | Function |
| [`setSmartState`](#setsmartstate) | Function |
| [`resetSmartState`](#resetsmartstate) | Function |
| [`clearSmartState`](#clearsmartstate) | Function |
| [`subscribeSmartState`](#subscribesmartstate) | Function |
| [`cookieStorage`](#cookiestorage) | Storage adapter, also in `/server` |
| [`readSmartCookie`](#readsmartcookie) | Function, also in `/server` |

### useSmartState

```ts
function useSmartState<T>(
  initialValue: T | (() => T),
  options?: SmartStateOptions<T>
): [T, SetSmartState<T>, SmartStateControls]
```

The state, its setter, and the [controls](#controls). Drop-in `useState` semantics, lazy initializer included. Built on `useSyncExternalStore`: consistent under concurrent rendering, and only the components using a key re-render. Renders the initial value on the server and while hydrating. [Getting started](/docs/getting-started).

### useSmartSelector

```ts
function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean, // default: Object.is
  from?: StorageRef
): S
```

A slice of a keyed state; re-renders only when the slice changes. Renders `selector(undefined)` on the server and while hydrating. [Selectors](/docs/selectors).

### useSmartHydrated

```ts
function useSmartHydrated(storageKey: string, from?: StorageRef): boolean
```

Whether the key's stored value has been read: `false` on the server, while hydrating and until an async storage answers. [Hydration](https://smart-state.luigimicca.com/docs/hydration).

### getSmartState

```ts
function getSmartState<T>(storageKey: string): T | undefined
```

The current value of a key a `useSmartState` has used; `undefined` before that, and always on the server. [Outside React](/docs/outside-react).

### setSmartState

```ts
function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
```

Writes a keyed state; every component using it re-renders. Does nothing before the key is used, and on the server.

### resetSmartState

```ts
function resetSmartState(storageKey: string): void
```

`reset()` from outside React: back to the initial value, persisted.

### clearSmartState

```ts
function clearSmartState(storageKey: string): void
```

`clear()` from outside React: the entry is removed and the state goes back to the initial value.

### subscribeSmartState

```ts
function subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void
```

Calls `listener` when the value changes; works before any component uses the key. Returns the unsubscribe function.

### cookieStorage

```ts
function cookieStorage(options?: CookieStorageOptions): StorageLike
```

A `StorageLike` over `document.cookie`, readable by the server. Options: `days` (`365`), `maxAge` (seconds; wins over `days`), `partitioned` (for a cookie in a cross-site iframe), `path` (`'/'`), `domain` (the current host), `sameSite` (`'lax'`), `secure` (`false`, always on with `sameSite: 'none'`). The same options return the same object. [Cookies and SSR](/docs/cookies-and-ssr#cookiestorage).

### readSmartCookie

```ts
function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>
): T | undefined
```

Reads a value `cookieStorage` wrote, from a raw `Cookie` header, with the same decoding as the hook. `undefined` when missing, expired or invalid. [Cookies and SSR](/docs/cookies-and-ssr#readsmartcookie).

The functions the whole family shares are exported too: `loadSmartState` and `declareSmartState`, `clearSmartStates` and `smartStateKeys`, `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`. The [family's reference](https://smart-state.luigimicca.com/docs/api#functions) describes each one.

The keyed functions and the selector take a last argument, `from`, that says which storage is meant when one key is used in two: `{ storageType: 'session' }` or `{ storage }`.

The keyed functions and `useSmartSelector` also have an overload for the keys of [`SmartStateRegistry`](/docs/typescript#typed-keys), which types them without generics.

## Options

`useSmartState`'s second argument. Every option but `persist` and `onError` exists only with `persist: true`.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Requires `storageKey`. |
| `storageKey` | `string` | | The storage key, and the key the state is shared under. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `AsyncStorageLike` | | A custom storage, sync or async; wins over `storageType`. Create it once. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync) over the `storage` event or a `BroadcastChannel`. |
| `ttl` | `number` (ms) | | How long a value stays fresh after its last write. [TTL](/docs/ttl). |
| `onExpire` | `() => void` | | Called when the value expires, in an open tab or found expired in storage. |
| `writeDebounce` | `number` (ms), or `throttle(ms)` | | Debounce storage writes (`0`: one write per tick), or throttle them; flushed on page hide, unmount and `flush()`. [Debounce](/docs/debounce-and-flush). |
| `partialize` | `(value) => Partial<T>` | | Persist only part of the value: `pick()`, `omit()` or a function. |
| `serializer` | `{ read(raw): T; write(value): string }` | JSON | Custom (de)serialization, sync or async, for `Set`, `Map`, `Date`, `NaN`… |
| `schema` | `StandardSchemaV1<unknown, T>` | | A Standard Schema validator, sync or async; wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validates data from storage and other tabs; throw to reject. |
| `version` | `number` | | The version of the stored shape. |
| `migrate` | `(value, fromVersion) => T \| undefined` | | Upgrades older stored values; `undefined` discards them. `migrations()` builds one from steps. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Merges stored plain objects over the initial one; `true` is shallow. |
| `onError` | `(error, context) => void` | `console.warn` | Read, write and sync failures. `context`: `'read' \| 'write' \| 'sync'`. |

## Controls

The third element of the tuple, `SmartStateControls`:

| | |
| --- | --- |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Remove the stored entry and go back to the initial value. |
| `flush()` | Write a pending debounced value to storage now; resolves once every write has landed. |
| `hydrated()`, `onHydrated(fn)`, `whenHydrated()`, `rehydrate()` | Whether the stored value has been read, a listener and a promise for it, and a fresh read. |
| `persistent()` | Whether what you set is being kept: `false` with blocked storage or after a failed write. |

## Types

| Type | What it is |
| --- | --- |
| `SmartStateOptions<T>` | `PersistOptions<T> \| EphemeralOptions`: the hook's options. |
| `PersistOptions<T>` | The options with `persist: true` and a required `storageKey`. |
| `EphemeralOptions` | `{ persist?: false; onError? }`: a state that is not persisted. |
| `DecodeOptions<T>` | `serializer`, `parse`, `schema`, `version`, `migrate`: how a stored value is read; shared by the hook and `readSmartCookie`. |
| `SmartStateReturn<T>` | `[T, SetSmartState<T>, SmartStateControls]`. |
| `SetSmartState<T>` | `(next: T \| ((current: T) => T)) => void`. |
| `SmartStateControls` | The [controls](#controls). |
| `Serializer<T>` | `{ read: (raw: string) => T; write: (value: T) => string }`. |
| `AsyncStorageLike` | `{ name?, getItem, setItem, removeItem }`, whose methods may return promises: what `storage` takes. |
| `StorageLike` | The same, synchronous and `localStorage`-compatible. |
| `StorageRef` | `{ storageType?, storage? }`: the `from` argument. |
| `CookieStorageOptions` | `{ days?, maxAge?, path?, domain?, sameSite?, secure?, partitioned? }`. |
| `StandardSchemaV1<Input, Output>` | The Standard Schema v1 interface, carried in the package so it depends on nothing. |
| `StandardSchemaResult<Output>` | What a Standard Schema's `validate` returns. |
| `SmartStateRegistry` | An empty interface to augment with your keys and their types. |

## The rest of the family

The same options and the same stored format exist for Vue, Nuxt, Solid, Svelte and plain TypeScript: see the [family's API reference](https://smart-state.luigimicca.com/docs/api).
