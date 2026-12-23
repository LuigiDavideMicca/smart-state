---
title: API reference
description: Every export, every option and every type of @smart-state/vue, the order of a read, and the stored format.
group: Reference
order: 120
---

Everything `@smart-state/vue` exports. One entry point, `import { … } from '@smart-state/vue'`, as ESM and CommonJS, with its types. Vue `>= 3.2` is the only peer dependency; `@smart-state/core`, the engine, is its only dependency.

## Exports

| Export | Kind |
| --- | --- |
| [`useState`](#usestate) | Composable |
| [`cookieStorage`](#cookiestorage) | Storage backend |
| [`readSmartCookie`](#readsmartcookie) | Function, safe on the server |
| [`SmartStatePlugin`](#smartstateplugin) | Vue plugin |

### useState

```ts
function useState<T>(
  initialValue: T,
  options?: UseStateReactiveOptions<T>
): [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]
```

The state as a Vue `Ref`, its setter, and `{ reset, clear, flush }`. Call it in `<script setup>`, in `setup()`, in `data()` through the plugin, inside an effect scope, or at module level for a state that lives for the session. [Getting started](/docs/getting-started).

| Returned | |
| --- | --- |
| `state` | A `Ref` (a `shallowRef` with `shallow: true`). Assigning it persists the new value. |
| `setState(next)` | A value, or an updater `(current) => next`. |
| `reset()` | Back to the initial value, persisted too when persistence is on. |
| `clear()` | Removes the persisted entry and goes back to the initial value. |
| `flush()` | Writes a pending debounced value now; does nothing without one. |

### cookieStorage

```ts
function cookieStorage(options?: CookieStorageOptions): StorageLike
```

A storage backend over `document.cookie`: pass it as `storage`. On the server, `getItem` returns `null` and writes do nothing. Calls with the same options return the same object. A value over the 4,096-byte cookie limit throws, and so reaches `onError`. [Cookie storage](/docs/cookies-and-ssr#cookie-storage).

| Option | Type | Default |
| --- | --- | --- |
| `days` | `number` | `365` |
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
| `storage` | `StorageLike` | | A custom backend, such as `cookieStorage()`; wins over `storageType`. |
| `shallow` | `boolean` | `false` | A [`shallowRef`](/docs/persistence#shallow-state) instead of a deep `ref`. |
| `deepWatch` | `boolean` | `false` | Persist [in-place nested edits](/docs/persistence#nested-edits-and-deepwatch) too. |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | [Sync across tabs](/docs/cross-tab-sync) over `storage` events (`true`, `'storage'`) or a `BroadcastChannel`. |
| `ttl` | `number` | | Milliseconds a persisted value stays fresh, from the [last write](/docs/ttl). |
| `writeDebounce` | `number` | | [Debounce writes](/docs/debounce-and-flush) by this many milliseconds. |
| `hydrate` | `'immediate' \| 'mounted'` | `'immediate'` | Read storage during setup, or [after mount](/docs/cookies-and-ssr#hydration) for server-rendered pages. |
| `serializer` | `Serializer<T>` | JSON | Turns the value into the stored string and back. |
| `schema` | `StandardSchemaV1<unknown, T>` | | Validates restored and synced data. Synchronous only. |
| `parse` | `(value: unknown) => T` | | Return the value or throw. Ignored when `schema` is set. |
| `version` | `number` | | The version of the stored shape. |
| `migrate` | `(value: unknown, fromVersion: number) => T \| undefined` | | Upgrades older values; `undefined` discards them. |
| `mergeDefaults` | `boolean \| ((stored: T, defaults: T) => T)` | `false` | Merge stored plain objects over the [defaults](/docs/persistence#defaults-for-new-fields). |
| `onError` | `(error: unknown, context: 'read' \| 'write' \| 'sync') => void` | `console.warn` | Receives every failure and every rejected value. |

## Order of a read

What happens to a stored string, from storage or from another tab:

1. The envelope is opened, if there is one. Past its `expires`, the value is dropped and, on a read from storage, deleted.
2. The `serializer` reads the payload (JSON by default).
3. If `version` is set and the stored one differs: a newer version is rejected; an older one goes through `migrate`.
4. `schema` validates it, or else `parse`.
5. `mergeDefaults` fills in missing fields.

A value dropped or rejected at any step means the initial value. A rejection is reported to `onError`.

## Types

```ts
interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

interface Serializer<T> {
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
  flush: () => void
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

`expires` is present with a `ttl`, `v` with a `version`, and the keys always come in that order. Every package of the [smart-state family](https://smart-state.luigimicca.com) reads and writes these exact bytes, and uses the same channel names: `vss:<storageKey>`, and `vss:session:<storageKey>` on `sessionStorage`.
