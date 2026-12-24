---
title: API reference
description: Every export, every option and every type of @smart-state/vue, the order of a read, and the stored format.
group: Reference
order: 120
---

Everything `@smart-state/vue` exports. `import { … } from '@smart-state/vue'`, as ESM and CommonJS, with its types. `@smart-state/vue/lite` has the same functions on an engine about a third smaller, for values that only need to persist. What it leaves out is in [the lite entries](https://smart-state.luigimicca.com/docs/lite). Vue `>= 3.3` is the only peer dependency; `@smart-state/core`, the engine, is its only dependency.

## Exports

| Export | Kind |
| --- | --- |
| [`useState`](#usestate), also as `useSmartState` | Composable |
| [`useSmartSelector`](#usesmartselector-and-usesmarthydrated), `useSmartHydrated` | Composables |
| `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState` | [By-key functions](/docs/outside-components#by-key) |
| [`cookieStorage`](#cookiestorage) | Storage backend |
| [`readSmartCookie`](#readsmartcookie) | Function, safe on the server |
| [`SmartStatePlugin`](#smartstateplugin) | Vue plugin |

### useState

```ts
function useState<T>(
  initialValue: T | (() => T),
  options?: UseStateReactiveOptions<T>
): [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]
```

The state as a Vue `Ref`, its setter, and the controls. A function as the initial value is called once. Call it in `<script setup>`, in `setup()`, in `data()` through the plugin, inside an effect scope, or at module level for a state that lives for the session. [Getting started](/docs/getting-started).

| Returned | |
| --- | --- |
| `state` | A `Ref` (a `shallowRef` with `shallow: true`). Assigning it persists the new value. |
| `setState(next)` | A value, or an updater `(current) => next`. |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Removes the persisted entry and goes back to the initial value. |
| `flush()` | Writes a pending debounced value now; resolves once every write has landed. |
| `hydrated()`, `onHydrated(fn)`, `whenHydrated()`, `rehydrate()` | Whether the stored value has been read, a listener and a promise for it, and a fresh read. `hydrated()` is reactive. |
| `persistent()` | Whether what you set is being kept. Reactive. |

### useSmartSelector and useSmartHydrated

```ts
function useSmartSelector<T, S>(
  storageKey: string | Ref<string> | (() => string),
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): Readonly<Ref<S>>

function useSmartHydrated(storageKey: string | Ref<string> | (() => string), from?: StorageRef): Readonly<Ref<boolean>>
```

A slice of a key that changes only when the slice does, and whether the key's stored value has been read. A selector that builds an object or an array wants `shallowEqual`. `from` says which storage is meant when one key is used in two. See [selectors](https://smart-state.luigimicca.com/docs/selectors) and [hydration](https://smart-state.luigimicca.com/docs/hydration).

### Other functions

The functions the whole family shares are exported too: `loadSmartState` and `declareSmartState`, `clearSmartStates` and `smartStateKeys`, `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`. The [family's reference](https://smart-state.luigimicca.com/docs/api#functions) describes each one.

### cookieStorage

```ts
function cookieStorage(options?: CookieStorageOptions): StorageLike
```

A storage backend over `document.cookie`: pass it as `storage`. On the server, `getItem` returns `null` and writes do nothing. Calls with the same options return the same object. A value over the 4,096-byte cookie limit throws, and so reaches `onError`. [Cookie storage](/docs/cookies-and-ssr#cookie-storage).

| Option | Type | Default |
| --- | --- | --- |
| `days` | `number` | `365` |
| `maxAge` | `number` (seconds) | none; wins over `days` |
| `partitioned` | `boolean` | `false`; turns `Secure` on |
| `path` | `string` | `'/'` |
| `domain` | `string` | the current host |
| `sameSite` | `'lax' \| 'strict' \| 'none'` | `'lax'` |
| `secure` | `boolean` | `false`; always on with `sameSite: 'none'` |

### readSmartCookie

```ts
function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: Pick<DecodeOptions<T>, 'serializer' | 'parse' | 'schema' | 'version' | 'migrate'>
): T | undefined
```

Reads a value `cookieStorage` wrote, from a `Cookie` header or `document.cookie`: URI-decoded, through the envelope, then `serializer`, `version` and `migrate`, `schema` or `parse`. Returns `undefined` when the cookie is missing, expired, from a newer version or invalid; it never throws. A key declared in `SmartStateRegistry` needs no type parameter. [The no-flash recipe](/docs/cookies-and-ssr#no-flash-read-the-cookie-on-the-server).

### SmartStatePlugin

```ts
const SmartStatePlugin: { install(app: App): void }
```

`app.use(SmartStatePlugin)` sets `app.config.globalProperties.$useSmartState` to `useState`, and types it on `ComponentCustomProperties`. [The Options API plugin](/docs/options-api).

## Options

All optional.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Needs a `storageKey`. |
| `storageKey` | `string \| Ref<string> \| ComputedRef<string> \| (() => string)` | `''` | The key. A ref or a getter is [followed when it changes](/docs/reactive-key); an empty key stores nothing. |
| `storageType` | `'local' \| 'session'` | `'local'` | `localStorage` or `sessionStorage`. |
| `storage` | `AsyncStorageLike` | | A custom storage, sync or async, such as `cookieStorage()`; wins over `storageType`. |
| `shallow` | `boolean` | `false` | A [`shallowRef`](/docs/persistence#shallow-state) instead of a deep `ref`. |
| `deepWatch` | `boolean` | `false` | Persist [in-place nested edits](/docs/persistence#nested-edits-and-deepwatch) too. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Sync across tabs](/docs/cross-tab-sync) over `storage` events (`true`, `'storage'`) or a `BroadcastChannel`. |
| `ttl` | `number` | | Milliseconds a persisted value stays fresh, from the [last write](/docs/ttl). |
| `onExpire` | `() => void` | | Called when the value expires. |
| `writeDebounce` | `number`, or `throttle(ms)` | | [Debounce writes](/docs/debounce-and-flush) by this many milliseconds (`0`: one write per tick), or throttle them. |
| `partialize` | `(value: T) => Partial<T>` | | Persist only [part of the value](/docs/persistence#only-part-of-a-value). |
| `hydrate` | `'auto' \| 'immediate' \| 'mounted'` | `'auto'` | When storage is read: [after mount](/docs/cookies-and-ssr#hydration) in a component hydrating server HTML and during setup elsewhere, always during setup, or always after mount. |
| `serializer` | `Serializer<T>` | JSON | Turns the value into the stored string and back. |
| `schema` | `StandardSchemaV1<unknown, T>` | | Validates restored and synced data. May be async. |
| `parse` | `(value: unknown) => T` | | Return the value or throw. Ignored when `schema` is set. |
| `version` | `number` | | The version of the stored shape. |
| `migrate` | `(value: unknown, fromVersion: number) => T \| undefined` | | Upgrades older values; `undefined` discards them. `migrations()` builds one from steps. |
| `mergeDefaults` | `boolean \| ((stored: T, defaults: T) => T)` | `false` | Merge stored plain objects over the [defaults](/docs/persistence#defaults-for-new-fields). |
| `onError` | `(error: unknown, context: 'read' \| 'write' \| 'sync') => void` | `console.warn` | Receives every failure and every rejected value. |

## Order of a read

What happens to a stored string, from storage or from another tab:

1. The envelope is opened, if there is one. Past its `expires`, the value is dropped and, on a read from storage, deleted.
2. The `serializer` reads the payload (JSON by default).
3. If `version` is set and the stored one differs: a newer version is rejected; an older one goes through `migrate`.
4. `schema` validates it, or else `parse`.
5. `mergeDefaults` fills in missing fields.

A stored value dropped or rejected at any step means the initial value. A value from another tab that is rejected leaves the state as it is. A rejection is reported to `onError`.

## Types

```ts
interface AsyncStorageLike { // StorageLike is the same, without the promises
  name?: string
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}

interface Serializer<T> { // both may return a promise
  read: (raw: string) => T
  write: (value: T) => string
}

type StorageKeySource = string | Ref<string> | ComputedRef<string> | (() => string)

interface UseStateReactiveOptions<T> extends Omit<UseStateOptions<T>, 'storageKey'> {
  storageKey?: StorageKeySource
}

type SetState<T> = (next: T | ((current: T) => T)) => void

interface UseStateControls {
  reset: () => void
  clear: () => void
  flush: () => Promise<void>
  hydrated: () => boolean
  onHydrated: (listener: () => void) => () => void
  whenHydrated: () => Promise<void>
  rehydrate: () => Promise<void>
  persistent: () => boolean
}

type UseStateReturn<T> = [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]

interface SmartStateRegistry {} // augment it: see TypeScript
```

`UseStateOptions<T>`, `DecodeOptions<T>`, `CookieStorageOptions`, `StandardSchemaV1` and `StandardSchemaResult` are exported too; see [TypeScript](/docs/typescript#the-exported-types).

## The stored format

Plain serializer output when neither `ttl` nor `version` is set; otherwise the envelope:

```json
{"__vss":1,"value":"<serializer output>","expires":1767225600000,"v":2}
```

`expires` is present with a `ttl`, `v` with a `version`, and the keys always come in that order. Every package of the [smart-state family](https://smart-state.luigimicca.com) reads and writes these exact bytes, and uses the same channel names: `vss:<storageKey>`, `vss:session:<storageKey>` on `sessionStorage`, and `vss:<name>:<storageKey>` for a storage with a `name`, cookies included.
