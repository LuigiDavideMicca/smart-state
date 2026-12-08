`useSmartState` takes the options of vue-smart-state's `useState`, passed straight through, with one difference and one addition. The options that are plain values can also be set as [defaults for the whole app](/docs/module-options).

## The difference: a string key

`storageKey` is a plain string here. It keys the storage entry, and also the payload and the [shared state](/docs/payload-and-hydration#one-state-per-key), so vue-smart-state's reactive keys — a ref, a computed or a getter — are not supported. For a key that changes, such as `'draft:' + id`, call `useSmartState` with the new key; a state is released once the last component using it unmounts.

## The addition: `payloadKey`

| Option | Type | Default | |
| --- | --- | --- | --- |
| `payloadKey` | `string \| false` | the `storageKey` | The key the server's value travels under in the Nuxt payload, and the key of the shared state. `false` turns both off: no payload, and a separate instance for each call. |

## Persistence

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Needs a `storageKey`. |
| `storageKey` | `string` | — | The storage key, and the key of the payload and the shared state. |
| `storageType` | `'local' \| 'session'` | `'local'` | `localStorage` or `sessionStorage`. |
| `storage` | `StorageLike` | — | A custom storage adapter, such as [`useCookieStorage()`](/docs/cookies). Wins over `storageType`. |
| `serializer` | `{ read(raw), write(value) }` | JSON | Custom (de)serialization. `write` must be deterministic. |
| `deepWatch` | `boolean` | `false` | Persist nested mutations too. In the browser only: on the server, assign a new value. |
| `shallow` | `boolean` | `false` | A `shallowRef` instead of a `ref`. |

## Time

| Option | Type | Default | |
| --- | --- | --- | --- |
| `ttl` | `number` | — | Milliseconds a stored value stays fresh, counted from the last write. When it runs out, the state goes back to the initial value in every open tab, exactly on time, and the entry is deleted. |
| `writeDebounce` | `number` | — | Wait this many milliseconds after the last change before writing. A pending write is flushed on unmount, when the page is hidden or closed, and by `flush()`. Ignored on the server. |

## Trusting what was stored

Storage can be edited by the visitor, and a cookie arrives with every request: treat both as untrusted input.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `schema` | `StandardSchemaV1` | — | Any Standard Schema — Zod 4, Valibot, ArkType — checking stored values, values from other tabs and the payload. Synchronous only. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | — | A plain guard: return the value or throw. |
| `version` | `number` | — | The version of the stored shape. Bump it when the shape changes. |
| `migrate` | `(value, fromVersion) => T \| undefined` | — | Upgrades a value stored by an older version; `undefined` discards it. Values from before versioning arrive as version `0`. A value from a **newer** version is never passed to it. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Shallow-merge a stored plain object over the initial one, so new fields get their defaults. |

Rejected data falls back to the initial value and is reported to `onError`. The payload is checked by `schema` and `parse`, but not by `version`, `migrate` or `mergeDefaults`: it was written by the same deploy.

## Tabs

| Option | Type | Default | |
| --- | --- | --- | --- |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | Keep every open tab in step: `true` or `'storage'` through the `storage` event, `'broadcast'` through a `BroadcastChannel` named `vss:<storageKey>`, which works with any storage, cookies included. Ignored on the server. |

Within one tab, states persisting under the same storage and key always stay in step, with or without `syncTabs`.

## Timing and errors

| Option | Type | Default | |
| --- | --- | --- | --- |
| `hydrate` | `'immediate' \| 'mounted'` | chosen by the module | When the browser reads storage while the page hydrates. See [Hydration](/docs/payload-and-hydration#hydration). |
| `onError` | `(error, context) => void` | `console.warn` | Called when a read, write or sync fails: `'read'`, `'write'` or `'sync'`. |

The full behaviour of every inherited option is in the [vue-smart-state documentation](https://vue-smart-state.luigimicca.com).
