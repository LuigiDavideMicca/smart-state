---
title: API reference
description: "Everything @smart-state/solid exports: createSmartState, every option, the controls, the by-key functions, the cookie helpers and the types."
group: Reference
order: 110
---

Everything `@smart-state/solid` exports, in one page: `createSmartState`, its options and controls, the by-key functions, the cookie helpers and the types.

```bash
npm install @smart-state/solid
```

Peer dependency: `solid-js` 1.8 or later, Solid 2 included. ESM only. The `solid`, `browser`, `node` and `import` export conditions all point at one file: the code has no JSX and no separate server build, and checks for a `window` at runtime.

## createSmartState

```ts
function createSmartState<T>(
  initialValue: T | (() => T),
  options?: SmartStateOptions<T>,
): SmartSignal<T> // [Accessor<T>, SetSmartState<T>, SmartStateControls]
```

| Parameter | |
| --- | --- |
| `initialValue` | The value to start from, or a function returning it, called once when the key's store is created. It is also what `reset()`, `clear()`, an expired `ttl` and an invalid stored value go back to. |
| `options` | See [Options](#options). Without them, a local signal. |

Returns `[value, setValue, controls]`:

- `value()` is the current value, tracked like any signal read.
- `setValue(next)` takes a value or an updater `(current) => next`. A value equal to the current one (`Object.is`) is ignored. It returns nothing.
- `controls` is `{ reset, clear, flush }`: see [Controls](#controls).

### Behaviour

- **Shared by key.** With `persist`, every call on the same `storageKey` and kind of storage is one store. The first initial value wins; later options are merged in, with a `console.warn` in development when they differ.
- **Ownership.** In the browser, the state subscribes to its store when it is created. Under an owner (a component, a `createRoot`), `onCleanup` removes the subscription; outside any owner it stays for the life of the page. When a key's last subscriber goes, a pending write is flushed and the store is freed.
- **On the server.** Returns the initial value and never touches storage. Each call is its own value; nothing is shared between requests.
- **Hydration.** Under an owner, while Solid is hydrating, the accessor returns the initial value, as the server rendered it, and switches to the stored value once mounted. A set before then switches to the stored value first. Client-only renders read storage at once.
- **Solid 1 and 2.** `onMount` or `onSettled`, `sharedConfig` or `isHydrating()`: looked up at runtime, so one build runs on both.

## Options

Without `persist`, the only option is `onError`. With `persist: true`:

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `true` | | Persist the value. Requires `storageKey`. |
| `storageKey` | `string` | | The storage key, and the key the state is shared under. Read once, at creation. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `StorageLike` | | A custom synchronous backend, such as `cookieStorage()`. Wins over `storageType`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync): the `storage` event, or a `BroadcastChannel`. |
| `ttl` | `number` (ms) | | [Expiry](/docs/ttl), counted from the last write. |
| `writeDebounce` | `number` (ms) | | [Debounced writes](/docs/debounce-and-flush). |
| `serializer` | `Serializer<T>` | JSON | `{ read, write }` for values JSON cannot hold. |
| `schema` | `StandardSchemaV1<unknown, T>` | | [Validation](/docs/validation-and-migrations) of stored and synced values. Synchronous. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validation by hand: return the value or throw. |
| `version` | `number` | | The [version](/docs/validation-and-migrations#versions-and-migrations) of the stored shape. |
| `migrate` | `(value: unknown, fromVersion: number) => T \| undefined` | | Upgrades older versions; `undefined` discards the value. |
| `mergeDefaults` | `boolean \| ((stored: T, defaults: T) => T)` | `false` | Merges a stored object over the initial one. |
| `onError` | `(error: unknown, context: 'read' \| 'write' \| 'sync') => void` | `console.warn` | Read, write and sync failures. |

## Controls

| | |
| --- | --- |
| `reset()` | Back to the initial value, persisted, and sent to other tabs. |
| `clear()` | Removes the stored entry and goes back to the initial value, in every tab that syncs. |
| `flush()` | Writes a pending debounced value now; a no-op without one. |

## By-key functions

Re-exported from `@smart-state/core`. See [By key, outside components](/docs/by-key).

```ts
getSmartState<T>(storageKey: string): T | undefined
setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
resetSmartState(storageKey: string): void
clearSmartState(storageKey: string): void
subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void
```

They act on a key a state has used in this page, and do nothing on the server. With [typed keys](/docs/typescript#typed-keys), the generics come from the registry.

## cookieStorage

```ts
cookieStorage(options?: CookieStorageOptions): StorageLike
```

A backend over `document.cookie` the server can read. Options: `days` (`365`), `path` (`'/'`), `domain`, `sameSite` (`'lax'`), `secure` (`false`, always on with `sameSite: 'none'`). Without a `document`, reads return `null` and writes do nothing. See [cookieStorage](/docs/solidstart#cookiestorage).

## readSmartCookie

```ts
readSmartCookie<T>(cookieHeader: string | null | undefined, storageKey: string, options?: DecodeOptions<T>): T | undefined
```

Reads a value written by `cookieStorage` from a `Cookie` header or `document.cookie`, through the same envelope, `serializer`, `migrate`, `schema` and `parse` as the state. `undefined` when missing, expired or invalid. See [readSmartCookie](/docs/solidstart#readsmartcookie).

## Types

`SmartSignal<T>`, `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `DecodeOptions<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`. What each one is: [The exported types](/docs/typescript#the-exported-types).

## Not in this package

`@smart-state/core`'s own `createSmartState` (an object with `get`, `set`, `subscribe` and `destroy`), the low-level store API for binding authors, and the format helpers are not re-exported: import them from `@smart-state/core`. It is already in your dependency tree; list it in your own `package.json` too, so strict package managers such as pnpm let you import it. Its reference is on the family site: [@smart-state/core](https://smart-state.luigimicca.com/docs/api/core).
