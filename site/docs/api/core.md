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
| `flush()` | Writes a pending debounced value now. |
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
```

See [Cookies and SSR](/docs/cookies-and-ssr).

## For bindings

What the framework packages are built from, exported for anyone writing a binding of their own:

| Export | |
| --- | --- |
| `bindSmartState(initial, options)` | `createSmartState`, alive only while something subscribes: a key nobody reads is freed. The Solid and Svelte packages use it. |
| `smartStore(initial, options, attached?)` | The shared store of a persisted key in the browser, or `undefined` (no `persist`, or the server). |
| `localStore(initial)` | A store of one user, in memory. |
| `watchSmartState(key, listener)` / `peekSmartState(key)` | Follow a key whichever store holds it, and read its live value. |
| `encodeEnvelope(written, expires?, version?)` / `decodeStored(raw, options, key)` | [The format](/docs/one-memory), both ways. |
| `joinChannel(name, listener)` / `channelName(key, session)` | One `BroadcastChannel` per name per tab. |
| `peersOf(storage, key)` | The same-tab users of a key, across engines. |

A `SmartStore` has `initial`, `get`, `set`, `controls` (`reset`, `clear`, `flush`) and `subscribe`, which counts its users: the last unsubscribe flushes a pending write and frees the store.

## Types

`SmartStateOptions<T>` (`PersistOptions<T> | EphemeralOptions`), `SmartState<T>`, `SmartStore<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `RegistryKey`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`, `Envelope`, `Decoded<T>`, `ErrorContext`.
