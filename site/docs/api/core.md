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
| `select(selector, listener, isEqual?)` | Calls `listener(slice)` when the slice changes; returns the unsubscribe function. See [selectors](/docs/selectors). |
| `flush()` | Writes a pending debounced value now; resolves once every write has landed. |
| `hydrated()` / `onHydrated(listener)` / `whenHydrated()` / `rehydrate()` | Whether the stored value has been read, a listener and a promise for when it is, and a fresh read. See [hydration](/docs/hydration). |
| `persistent()` | Whether what you set is [being kept](/docs/persistence#when-storage-may-be-missing). |
| `destroy()` | Lets go: removes its listeners, flushes a pending write and frees the key if nothing else uses it. Afterwards it can still be read and set, reading and writing storage directly. |

A persisted state shares one store per storage and key with every other user in the tab. It stays in memory until `destroy()`, so debounced writes, the TTL and tab sync work with or without a listener. On the server it is a plain value that starts from `initialValue`.

## By key

```ts
getSmartState<T>(key, from?: StorageRef): T | undefined
setSmartState<T>(key, next: T | ((current: T) => T), from?: StorageRef): void
resetSmartState(key, from?: StorageRef): void
clearSmartState(key, from?: StorageRef): void
subscribeSmartState<T>(key, listener: (value: T) => void, from?: StorageRef): () => void
loadSmartState<T>(key, from?: StorageRef): Promise<T | undefined>
declareSmartState<T>(initialValue: T | (() => T), options: PersistOptions<T>): void
```

`from` is `{ storageType }` or `{ storage }`: which storage is meant when one key is used in two.

See [By key, from anywhere](/docs/outside-react). Typed by the `SmartStateRegistry` interface: see [typed keys](/docs/typescript#typed-keys).

## The whole page

```ts
smartStateKeys(): string[]
clearSmartStates(match?: (key: string) => boolean): void
pauseSmartStates(): void
resumeSmartStates(): void
configureSmartState(config: { prefix?: string; onError?: …; client?: boolean }): void
```

See [pause and cookie consent](/docs/consent) and [settings for the whole app](/docs/app-settings).

## Storages

`memoryStorage()` and `fallbackStorage(...storages)`: see [when storage may be missing](/docs/persistence#when-storage-may-be-missing). `refreshStorage(storage)` makes the states on a storage read it again.

## Helpers

| | |
| --- | --- |
| `pick(...paths)`, `omit(...paths)` | Build a [`partialize`](/docs/serializers#persisting-part-of-a-value). |
| `mergeDeep` | A `mergeDefaults` that goes into nested objects. |
| `shallowEqual` | An `isEqual` for [selectors](/docs/selectors). |
| `throttle(ms)` | A `writeDebounce` that writes [at a steady pace](/docs/debounce-and-flush#throttle-instead). |
| `migrations(steps)` | A `migrate` made of [one step per version](/docs/validation-and-migrations#one-step-per-version). |
| `json` | The default serializer. |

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
| `@smart-state/core/lite` | `createSmartState` and the by-key functions on the [lite engine](/docs/lite). |
| `@smart-state/core/url` | `urlStorage`, `bare`, `readSmartUrl`, `urlChanged`: see [state in the URL](/docs/url-state). |
| `@smart-state/core/history` | `withHistory`, `keyedState`: see [undo and redo](/docs/history). |
| `@smart-state/core/compress` | `compressed({ serializer?, threshold? })`: see [compression](/docs/serializers#compression). |
| `@smart-state/core/idb` | `indexedDBStorage({ dbName?, storeName? })`: see [async storage](/docs/async-storage). |
| `@smart-state/core/serializers` | `richJson`: see [serializers](/docs/serializers). |
| `@smart-state/core/crypto` | `encrypted({ key, previousKeys?, acceptPlaintext?, serializer? })`, `deriveKey(passphrase, salt)`: see [encryption](/docs/encryption). |
| `@smart-state/core/devtools` | `connectDevtools({ name?, keys? })`: see [devtools](/docs/devtools). |

`@smart-state/core/internal` holds what the framework packages are built from (`smartStore`, `bindSmartState`, `decodeStored`…). It is not covered by semver: see [stability](/docs/stability).

## Types

`SmartStateOptions<T>` (`PersistOptions<T> | EphemeralOptions`), `SmartState<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `RegistryKey`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `MaybePromise<T>`, `StorageRef`, `SmartStateConfig`, `Partialize<T>`, `PathOf<T>`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`, `ErrorContext`.
