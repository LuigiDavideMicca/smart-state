---
title: Options
description: "Every option of useSmartState: the ones @smart-state/vue gives it, and payloadKey, which the module adds."
group: Reference
order: 80
---

`useSmartState` takes the options of `@smart-state/vue`'s `useState`, passed straight through, with one difference and one addition. The options that are plain values can also be set once as [defaults for the whole app](/docs/module-options).

## The difference: a string key

`storageKey` is a plain string here. It keys the storage entry, and also the payload and the [shared state](/docs/payload-and-hydration#one-state-per-key), so the reactive keys `@smart-state/vue` accepts (a ref, a computed or a getter) are not supported. For a key that changes, such as `` `draft:${id}` ``, call `useSmartState` with the new key, for instance in a component keyed on the id; a state is released once the last component using it unmounts.

## The addition: `payloadKey`

| Option | Type | Default | |
| --- | --- | --- | --- |
| `payloadKey` | `string \| false` | the `storageKey` | The key the server's value travels under in the Nuxt payload, and the key of the shared state. `false` turns both off: no payload, and a separate instance for each call. |

A state with no `storageKey` can still be shared and carried in the payload: give it a `payloadKey`.

## Persistence

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Needs a `storageKey`. |
| `storageKey` | `string` | none | The storage key, and the key of the payload and the shared state. |
| `storageType` | `'local' \| 'session'` | `'local'` | `localStorage` or `sessionStorage`. |
| `storage` | `StorageLike` | none | A custom storage backend, such as [`useCookieStorage()`](/docs/cookies). Wins over `storageType`. |
| `serializer` | `{ read(raw), write(value) }` | JSON | Custom (de)serialization. `write` must be deterministic. |
| `deepWatch` | `boolean` | `false` | Persist nested mutations too. In the browser only: on the server, assign a new value. |
| `shallow` | `boolean` | `false` | A `shallowRef` instead of a `ref`. |

## Time

| Option | Type | Default | |
| --- | --- | --- | --- |
| `ttl` | `number` | none | Milliseconds a stored value stays fresh, counted from the last write. When it runs out, the state goes back to the initial value in every open tab, and the entry is deleted. |
| `writeDebounce` | `number` | none | Wait this many milliseconds after the last change before writing. A pending write is flushed on unmount, when the page is hidden or closed, and by `flush()`. Ignored on the server. |

## Trusting what was stored

Storage can be edited by the visitor, and a cookie arrives with every request: treat both as untrusted input. [Validation and migrations](/docs/validation-and-migrations) walks through them.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `schema` | `StandardSchemaV1` | none | Any Standard Schema (Zod 4, Valibot, ArkType…) checking stored values, values from other tabs and the payload. Synchronous only. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | none | A plain guard: return the value or throw. |
| `version` | `number` | none | The version of the stored shape. Bump it when the shape changes. |
| `migrate` | `(value, fromVersion) => T \| undefined` | none | Upgrades a value stored by an older version; `undefined` discards it. Values from before versioning arrive as version `0`. A value from a **newer** version is never passed to it. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Shallow-merge a stored plain object over the initial one, so new fields get their defaults. |

Rejected data falls back to the initial value and is reported to `onError`. The payload is checked by `schema` and `parse`, but not by `version`, `migrate` or `mergeDefaults`: it was written by the same deploy.

## Tabs

| Option | Type | Default | |
| --- | --- | --- | --- |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | Keep every open tab in step: `true` or `'storage'` through the `storage` event, `'broadcast'` through a `BroadcastChannel` named `vss:<storageKey>`, which works with any storage, cookies included. Ignored on the server. |

Within one tab, states persisting under the same storage and key always stay in step, with or without `syncTabs`. With `sessionStorage`, use `'broadcast'`: the `storage` event does not cross tabs there.

## Timing and errors

| Option | Type | Default | |
| --- | --- | --- | --- |
| `hydrate` | `'immediate' \| 'mounted'` | chosen by the module | When the browser reads storage while the page hydrates. See [Hydration](/docs/payload-and-hydration#hydration). |
| `onError` | `(error, context) => void` | `console.warn` | Called when a read, write or sync fails, with `'read'`, `'write'` or `'sync'`. |

Every inherited option behaves as it does in `@smart-state/vue`; its own site has [the long version](https://vue-smart-state.luigimicca.com/docs).
