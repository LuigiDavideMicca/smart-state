---
title: "@smart-state/core"
description: "createSmartState, the by-key functions, cookies, the format: the framework-free engine."
group: API
order: 220
---

```bash
npm install @smart-state/core
```

The framework-free engine of the family, and its vanilla API. No dependencies, no `'use client'`, safe on the server. Every other package depends on it; install it directly for code with no framework, or to share state between parts of a page built with different ones.

## `createSmartState`

```ts
function createSmartState<T>(initialValue: T | (() => T), options?: SmartStateOptions<T>): SmartState<T>
```

| Member | |
| --- | --- |
| `initial` | The initial value (a lazy initializer has run). |
| `get()` | The current value. |
| `set(next)` | A value or an updater `(current) => next`. |
| `subscribe(listener)` | Calls `listener(value)` on every change; returns the unsubscribe function. |
| `reset()` | Back to the initial value, persisted too. |
| `clear()` | Removes the persisted entry, back to the initial value. |
| `flush()` | Writes a pending debounced value now; resolves once every write has landed. |
| `hydrated()` / `onHydrated(listener)` / `rehydrate()` | Whether the stored value has been read, a listener for when it is, and a fresh read. See [hydration](/docs/hydration). |
| `destroy()` | Lets go: removes its listeners, flushes a pending write and frees the key if nothing else uses it. Afterwards it can still be read and set, reading and writing storage directly. |

A persisted state shares one store per storage and key with every other user in the tab. It stays in memory until `destroy()`, so debounced writes, the TTL and tab sync work with or without a listener. On the server it is a plain value that starts from `initialValue`.

## By key

```ts
getSmartState<T>(key): T | undefined
setSmartState<T>(key, next: T | ((current: T) => T)): void
resetSmartState(key): void
clearSmartState(key): void
subscribeSmartState<T>(key, listener: (value: T) => void): () => void
```

See [By key, from anywhere](/docs/outside-react). Typed by the `SmartStateRegistry` interface: see [typed keys](/docs/typescript#typed-keys).

## Cookies

```ts
cookieStorage(options?: CookieStorageOptions): StorageLike
readSmartCookie<T>(cookieHeader: string | null | undefined, key: string, options?: DecodeOptions<T>): T | undefined
readSmartCookieAsync<T>(cookieHeader: string | null | undefined, key: string, options?: DecodeOptions<T>): Promise<T | undefined>
```

`readSmartCookie` is synchronous: with an async serializer, `migrate` or schema it returns `undefined` and warns; in that case, use `readSmartCookieAsync`. `COOKIE_LIMIT` is the 4096-byte limit a cookie write checks against.

See [Cookies and SSR](/docs/cookies-and-ssr).

## Opt-in entries

| Entry | Exports |
| --- | --- |
| `@smart-state/core/idb` | `indexedDBStorage({ dbName?, storeName? })`: see [async storage](/docs/async-storage). |
| `@smart-state/core/serializers` | `richJson`: see [serializers](/docs/serializers). |
| `@smart-state/core/crypto` | `encrypted({ key, serializer? })`, `deriveKey(passphrase, salt)`: see [encryption](/docs/encryption). |
| `@smart-state/core/devtools` | `connectDevtools({ name?, keys? })`: see [devtools](/docs/devtools). |

`@smart-state/core/internal` holds what the framework packages are built from (`smartStore`, `bindSmartState`, `decodeStored`…). It is not covered by semver: see [stability](/docs/stability).

## Types

`SmartStateOptions<T>` (`PersistOptions<T> | EphemeralOptions`), `SmartState<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `RegistryKey`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `MaybePromise<T>`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`, `ErrorContext`.
