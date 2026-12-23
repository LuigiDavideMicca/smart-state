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
| `@smart-state/react/server` | none | `readSmartCookie`, `cookieStorage` and the types `CookieStorageOptions`, `DecodeOptions`, `Serializer`, `SmartStateRegistry`, `StandardSchemaResult`, `StandardSchemaV1`, `StorageLike`. No React. |

In a React Server Component, import from `/server`; see [Next.js](/docs/nextjs#two-entries).

## Functions

| Export | Kind |
| --- | --- |
| [`useSmartState`](#usesmartstate) | Hook |
| [`useSmartSelector`](#usesmartselector) | Hook |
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

The state, its setter, and `{ reset, clear, flush }`. Drop-in `useState` semantics, lazy initializer included. Built on `useSyncExternalStore`: consistent under concurrent rendering, and only the components using a key re-render. Renders the initial value on the server and while hydrating. [Getting started](/docs/getting-started).

### useSmartSelector

```ts
function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean // default: Object.is
): S
```

A slice of a keyed state; re-renders only when the slice changes. Renders `selector(undefined)` on the server and while hydrating. [Selectors](/docs/selectors).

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

A `StorageLike` over `document.cookie`, readable by the server. Options: `days` (`365`), `path` (`'/'`), `domain` (the current host), `sameSite` (`'lax'`), `secure` (`false`, always on with `sameSite: 'none'`). The same options return the same object. [Cookies and SSR](/docs/cookies-and-ssr#cookiestorage).

### readSmartCookie

```ts
function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>
): T | undefined
```

Reads a value `cookieStorage` wrote, from a raw `Cookie` header, with the same decoding as the hook. `undefined` when missing, expired or invalid. [Cookies and SSR](/docs/cookies-and-ssr#readsmartcookie).

The keyed functions and `useSmartSelector` also have an overload for the keys of [`SmartStateRegistry`](/docs/typescript#typed-keys), which types them without generics.

## Options

`useSmartState`'s second argument. Every option but `persist` and `onError` exists only with `persist: true`.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Requires `storageKey`. |
| `storageKey` | `string` | | The storage key, and the key the state is shared under. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `StorageLike` | | A custom synchronous backend; wins over `storageType`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync) over the `storage` event or a `BroadcastChannel`. |
| `ttl` | `number` (ms) | | How long a value stays fresh after its last write. [TTL](/docs/ttl). |
| `writeDebounce` | `number` (ms) | | Debounce storage writes; flushed on page hide, unmount and `flush()`. [Debounce](/docs/debounce-and-flush). |
| `serializer` | `{ read(raw): T; write(value): string }` | JSON | Custom (de)serialization, for `Set`, `Map`, `Date`, `NaN`… |
| `schema` | `StandardSchemaV1<unknown, T>` | | A Standard Schema validator, sync only; wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validates data from storage and other tabs; throw to reject. |
| `version` | `number` | | The version of the stored shape. |
| `migrate` | `(value, fromVersion) => T \| undefined` | | Upgrades older stored values; `undefined` discards them. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Merges stored plain objects over the initial one; `true` is shallow. |
| `onError` | `(error, context) => void` | `console.warn` | Read, write and sync failures. `context`: `'read' \| 'write' \| 'sync'`. |

## Controls

The third element of the tuple, `SmartStateControls`:

| | |
| --- | --- |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Remove the stored entry and go back to the initial value. |
| `flush()` | Write a pending debounced value to storage now; does nothing without one. |

## Types

| Type | What it is |
| --- | --- |
| `SmartStateOptions<T>` | `PersistOptions<T> \| EphemeralOptions`: the hook's options. |
| `PersistOptions<T>` | The options with `persist: true` and a required `storageKey`. |
| `EphemeralOptions` | `{ persist?: false; onError? }`: a state that is not persisted. |
| `DecodeOptions<T>` | `serializer`, `parse`, `schema`, `version`, `migrate`: how a stored value is read; shared by the hook and `readSmartCookie`. |
| `SmartStateReturn<T>` | `[T, SetSmartState<T>, SmartStateControls]`. |
| `SetSmartState<T>` | `(next: T \| ((current: T) => T)) => void`. |
| `SmartStateControls` | `{ reset, clear, flush }`. |
| `Serializer<T>` | `{ read: (raw: string) => T; write: (value: T) => string }`. |
| `StorageLike` | `{ getItem, setItem, removeItem }`, synchronous, `localStorage`-compatible. |
| `CookieStorageOptions` | `{ days?, path?, domain?, sameSite?, secure? }`. |
| `StandardSchemaV1<Input, Output>` | The Standard Schema v1 interface, carried in the package so it depends on nothing. |
| `StandardSchemaResult<Output>` | What a Standard Schema's `validate` returns. |
| `SmartStateRegistry` | An empty interface to augment with your keys and their types. |

## The rest of the family

The same options and the same stored format exist for Vue, Nuxt, Solid, Svelte and plain TypeScript: see the [family's API reference](https://smart-state.luigimicca.com/docs/api).
