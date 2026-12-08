Everything `smart-state` exports. One entry point: `import { … } from 'smart-state'`, ESM and CommonJS, with a `'use client'` directive.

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
| [`cookieStorage`](#cookiestorage) | Storage adapter |
| [`readSmartCookie`](#readsmartcookie) | Function; from `smart-state/server` in Server Components |

### useSmartState

```ts
function useSmartState<T>(
  initialValue: T | (() => T),
  options?: SmartStateOptions<T>
): [T, SetSmartState<T>, SmartStateControls]
```

The state, its setter, and `{ reset, clear, flush }`. Built on `useSyncExternalStore`: concurrent-mode correct, tearing-safe, and it re-renders only the components that use the key. [Getting started](/docs/getting-started).

### useSmartSelector

```ts
function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean // default Object.is
): S
```

A slice of a keyed state; re-renders only when the slice changes. [Selectors](/docs/selectors).

### getSmartState

```ts
function getSmartState<T>(storageKey: string): T | undefined
```

The current value of a key that a `useSmartState` call has used; `undefined` before that, and always on the server. [Outside React](/docs/outside-react).

### setSmartState

```ts
function setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
```

Writes a keyed state; every subscribed component re-renders. A no-op before the key is used, and on the server.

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

A `StorageLike` over `document.cookie`, readable by the server. Options: `days` (`365`), `path` (`'/'`), `domain` (the current host), `sameSite` (`'lax'`), `secure` (`true` when `sameSite: 'none'`). [Cookies, SSR and Next.js](/docs/cookies-and-ssr).

### readSmartCookie

```ts
function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>
): T | undefined
```

Reads a value `cookieStorage` wrote, from a raw `Cookie` header, with the same decoding as the hook. `undefined` when missing, expired or invalid. In a Server Component, import it from `smart-state/server` (since 0.4.1), which exports it with `cookieStorage` and the types and carries no `'use client'` directive.

The keyed functions also have an overload for the keys of [`SmartStateRegistry`](/docs/typescript#typed-keys), which types them without generics.

## Options

`useSmartState`'s second argument. Every option but `persist` and `onError` exists only with `persist: true`.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Requires `storageKey`. |
| `storageKey` | `string` | — | The storage key; also the sharing key across components. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage to use. |
| `storage` | `StorageLike` | — | Custom synchronous backend; wins over `storageType`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | Sync across tabs via the `storage` event or a `BroadcastChannel`. |
| `ttl` | `number` | — | Milliseconds a persisted value stays fresh after its last write. |
| `writeDebounce` | `number` | — | Debounce storage writes; flushed on page hide, unmount and `flush()`. |
| `serializer` | `{ read(raw): T; write(value): string }` | JSON | Custom (de)serialization, for `Set`, `Map`, `Date`, `NaN`… |
| `onError` | `(error, context) => void` | `console.warn` | Called on read, write and sync failures. `context`: `'read' \| 'write' \| 'sync'`. |
| `parse` | `(value: unknown) => T` | — | Validates untrusted data from storage and other tabs; throw to reject. |
| `schema` | `StandardSchemaV1<unknown, T>` | — | A Standard Schema validator, sync only; wins over `parse`. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Merge stored plain objects over the defaults; `true` is shallow. |
| `version` | `number` | — | Schema version of the persisted value. |
| `migrate` | `(value, fromVersion) => T \| undefined` | — | Upgrades older persisted values; `undefined` discards them. |

## Controls

The third element of the tuple, `SmartStateControls`:

| | |
| --- | --- |
| `reset()` | Back to the initial value (persisted too, when persistence is on). |
| `clear()` | Remove the persisted entry and go back to the initial value. |
| `flush()` | Write a pending debounced value to storage right now; a no-op without one. |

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
| `StandardSchemaV1<Input, Output>` | The Standard Schema v1 interface, vendored to stay dependency-free. |
| `StandardSchemaResult<Output>` | What a Standard Schema's `validate` returns. |
| `SmartStateRegistry` | An empty interface to augment with your keys and their types. |
