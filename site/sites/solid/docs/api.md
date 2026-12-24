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

`@smart-state/solid/lite` has the same functions on an engine about a third smaller, for values that only need to persist. What it leaves out is in [the lite entries](https://smart-state.luigimicca.com/docs/lite).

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
- `controls` has `reset`, `clear`, `flush` and a few more: see [Controls](#controls).

### Behaviour

- **Shared by key.** With `persist`, every call on the same `storageKey` and kind of storage is one store. The first initial value wins; later options are merged in, with a `console.warn` in development when they differ.
- **Ownership.** In the browser, the state subscribes to its store when it is created. Under an owner (a component, a `createRoot`), `onCleanup` removes the subscription; outside any owner it stays for the life of the page. When a key's last subscriber goes, a pending write is flushed and the store is freed.
- **On the server.** Returns the initial value and never touches storage. Each call is its own value; nothing is shared between requests.
- **Hydration.** Under an owner, while Solid is hydrating, the accessor returns the initial value, as the server rendered it, and switches to the stored value once mounted. A set before then switches to the stored value first. Client-only renders read storage at once.
- **Solid 1 and 2.** The package imports only what both export, so one build runs on both and your bundler keeps only the parts of `solid-js` it uses.

## Options

Without `persist`, the only option is `onError`. With `persist: true`:

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `true` | | Persist the value. Requires `storageKey`. |
| `storageKey` | `string \| Accessor<string>` | | The storage key, and the key the state is shared under. An accessor is followed when it changes. |
| `storageType` | `'local' \| 'session'` | `'local'` | Which web storage. |
| `storage` | `AsyncStorageLike` | | A custom storage, sync or async, such as `cookieStorage()`. Wins over `storageType`. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Cross-tab sync](/docs/cross-tab-sync): the `storage` event, or a `BroadcastChannel`. |
| `ttl` | `number` (ms) | | [Expiry](/docs/ttl), counted from the last write. |
| `onExpire` | `() => void` | | Called when the value expires, in an open tab or found expired in storage. |
| `writeDebounce` | `number` (ms), or `throttle(ms)` | | [Debounced writes](/docs/debounce-and-flush): `0` makes one write per tick, `throttle(ms)` writes at a steady pace. |
| `partialize` | `(value: T) => Partial<T>` | | Persist only [part of the value](/docs/persistence#only-part-of-a-value). |
| `serializer` | `Serializer<T>` | JSON | `{ read, write }` for values JSON cannot hold. |
| `schema` | `StandardSchemaV1<unknown, T>` | | [Validation](/docs/validation-and-migrations) of stored and synced values. May be async. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | | Validation by hand: return the value or throw. |
| `version` | `number` | | The [version](/docs/validation-and-migrations#versions-and-migrations) of the stored shape. |
| `migrate` | `(value: unknown, fromVersion: number) => T \| undefined` | | Upgrades older versions; `undefined` discards the value. `migrations()` builds one from steps. |
| `mergeDefaults` | `boolean \| ((stored: T, defaults: T) => T)` | `false` | Merges a stored object over the initial one. |
| `onError` | `(error: unknown, context: 'read' \| 'write' \| 'sync') => void` | `console.warn` | Read, write and sync failures. |

## Controls

| | |
| --- | --- |
| `reset()` | Back to the initial value, persisted, and sent to other tabs. |
| `clear()` | Removes the stored entry and goes back to the initial value, in every tab that syncs. |
| `flush()` | Writes a pending debounced value now; resolves once every write has landed. |
| `hydrated()`, `onHydrated(fn)`, `whenHydrated()`, `rehydrate()` | Whether the stored value has been read, a listener and a promise for it, and a fresh read. `hydrated()` is reactive. |
| `persistent()` | Whether what you set is being kept: `false` with blocked storage or after a failed write. Reactive. |
| `destroy()` | Lets go of the key. An owner's cleanup calls it for you; call it yourself for a state made outside any owner. |

## createSmartSelector and createSmartHydrated

```ts
createSmartSelector<T, S>(
  storageKey: string | Accessor<string>,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef,
): Accessor<S>

createSmartHydrated(storageKey: string | Accessor<string>, from?: StorageRef): Accessor<boolean>
```

A slice of a key that changes only when the slice does, and whether the key's stored value has been read. Neither needs the state itself. See [Reading a slice](/docs/signals-and-owners#reading-a-slice) and, on the family site, [hydration](https://smart-state.luigimicca.com/docs/hydration).

## By-key functions

Re-exported from `@smart-state/core`. See [By key, outside components](/docs/by-key).

```ts
getSmartState<T>(storageKey: string): T | undefined
setSmartState<T>(storageKey: string, next: T | ((current: T) => T)): void
resetSmartState(storageKey: string): void
clearSmartState(storageKey: string): void
subscribeSmartState<T>(storageKey: string, listener: (value: T) => void): () => void
```

They act on a key a state has used in this page, and do nothing on the server. With [typed keys](/docs/typescript#typed-keys), the generics come from the registry. The last argument of each, `from`, says which storage is meant when one key is used in two: `{ storageType: 'session' }` or `{ storage }`.

The functions the whole family shares are exported too: `loadSmartState` and `declareSmartState`, `clearSmartStates` and `smartStateKeys`, `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`. The [family's reference](https://smart-state.luigimicca.com/docs/api#functions) describes each one.

## cookieStorage

```ts
cookieStorage(options?: CookieStorageOptions): StorageLike
```

A backend over `document.cookie` the server can read. Options: `days` (`365`), `maxAge` (seconds; wins over `days`), `partitioned`, `path` (`'/'`), `domain`, `sameSite` (`'lax'`), `secure` (`false`, always on with `sameSite: 'none'`). Without a `document`, reads return `null` and writes do nothing. See [cookieStorage](/docs/solidstart#cookiestorage).

## readSmartCookie

```ts
readSmartCookie<T>(cookieHeader: string | null | undefined, storageKey: string, options?: DecodeOptions<T>): T | undefined
```

Reads a value written by `cookieStorage` from a `Cookie` header or `document.cookie`, through the same envelope, `serializer`, `migrate`, `schema` and `parse` as the state. `undefined` when missing, expired or invalid. See [readSmartCookie](/docs/solidstart#readsmartcookie).

## Types

`SmartSignal<T>`, `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `DecodeOptions<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `StorageRef`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`. What each one is: [The exported types](/docs/typescript#the-exported-types).

## Not in this package

`@smart-state/core`'s own `createSmartState` (an object with `get`, `set`, `subscribe` and `destroy`), the low-level store API for binding authors, and the format helpers are not re-exported: import them from `@smart-state/core`. It is already in your dependency tree; list it in your own `package.json` too, so strict package managers such as pnpm let you import it. Its reference is on the family site: [@smart-state/core](https://smart-state.luigimicca.com/docs/api/core).
