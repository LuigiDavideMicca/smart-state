---
title: Options
description: "Every option of useSmartState: the ones @smart-state/vue gives it, and payloadKey, which the module adds."
group: Reference
order: 80
---

`useSmartState` takes the options of `@smart-state/vue`'s `useState`, passed straight through, with one addition. The options that are plain values can also be set once as [defaults for the whole app](/docs/module-options).

## A key that changes

`storageKey` may be a ref, a computed or a getter, such as `` () => `draft:${id.value}` ``: a pending write goes to the old key, and the state reads the new one. Such a state is not shared through the payload, so a value kept in `localStorage` appears after hydration, and each call has its own ref. Calls on the same key still stay in step.

## The addition: `payloadKey`

| Option | Type | Default | |
| --- | --- | --- | --- |
| `payloadKey` | `string \| false` | the `storageKey` | The key the server's value travels under in the Nuxt payload, and the key of the shared state. `false` turns both off: no payload, and a separate instance for each call. |

A state with no `storageKey` can still be shared and carried in the payload: give it a `payloadKey`.

## Persistence

| Option | Type | Default | |
| --- | --- | --- | --- |
| `persist` | `boolean` | `false` | Persist to storage. Needs a `storageKey`. |
| `storageKey` | `string`, a ref, a computed or a getter | none | The storage key, and the key of the payload and the shared state. |
| `storageType` | `'local' \| 'session'` | `'local'` | `localStorage` or `sessionStorage`. |
| `storage` | `AsyncStorageLike` | none | A custom storage, sync or async, such as [`useCookieStorage()`](/docs/cookies). Wins over `storageType`. |
| `partialize` | `(value) => Partial<T>` | none | Persist only part of the value: `pick()`, `omit()` or a function. Applied on the server too, but the payload still carries the whole value. |
| `serializer` | `{ read(raw), write(value) }` | JSON | Custom (de)serialization. `write` must be deterministic. |
| `deepWatch` | `boolean` | `false` | Persist nested mutations too. In the browser only: on the server, assign a new value. |
| `shallow` | `boolean` | `false` | A `shallowRef` instead of a `ref`. |

## Time

| Option | Type | Default | |
| --- | --- | --- | --- |
| `ttl` | `number` | none | Milliseconds a stored value stays fresh, counted from the last write. When it runs out, the state goes back to the initial value in every open tab, and the entry is deleted. |
| `onExpire` | `() => void` | none | Called in the browser when the value expires. |
| `writeDebounce` | `number`, or `throttle(ms)` | none | Wait this many milliseconds after the last change before writing, or, with `throttle` from `@smart-state/vue`, write at most once in that time. A pending write is flushed on unmount, when the page is hidden or closed, and by `flush()`. Ignored on the server. |

## Trusting what was stored

Storage can be edited by the visitor, and a cookie arrives with every request: treat both as untrusted input. [Validation and migrations](/docs/validation-and-migrations) walks through them.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `schema` | `StandardSchemaV1` | none | Any Standard Schema (Zod 4, Valibot, ArkType…) checking stored values, values from other tabs and the payload. Keep it synchronous: an async one cannot check the payload. Wins over `parse`. |
| `parse` | `(value: unknown) => T` | none | A plain guard: return the value or throw. |
| `version` | `number` | none | The version of the stored shape. Bump it when the shape changes. |
| `migrate` | `(value, fromVersion) => T \| undefined` | none | Upgrades a value stored by an older version; `undefined` discards it. `migrations()` from `@smart-state/vue` builds one from steps. Values from before versioning arrive as version `0`. A value from a **newer** version is never passed to it. |
| `mergeDefaults` | `boolean \| (stored, defaults) => T` | `false` | Shallow-merge a stored plain object over the initial one, so new fields get their defaults. |

Rejected data falls back to the initial value and is reported to `onError`. The payload is checked by `schema` and `parse`, but not by `version`, `migrate` or `mergeDefaults`: it was written by the same deploy.

## Tabs

| Option | Type | Default | |
| --- | --- | --- | --- |
| `syncTabs` | `boolean \| 'storage' \| 'broadcast'` | `false` | Keep every open tab in step: `true` or `'storage'` through the `storage` event, `'broadcast'` through a `BroadcastChannel`, which works with any storage, cookies included. Ignored on the server. |

Within one tab, states persisting under the same storage and key always stay in step, with or without `syncTabs`. With `sessionStorage`, use `'broadcast'`: the `storage` event does not cross tabs there.

## Timing and errors

| Option | Type | Default | |
| --- | --- | --- | --- |
| `hydrate` | `'auto' \| 'immediate' \| 'mounted'` | chosen by the module | When the browser reads storage while the page hydrates. See [Hydration](/docs/payload-and-hydration#hydration). |
| `onError` | `(error, context) => void` | `console.warn` | Called when a read, write or sync fails, with `'read'`, `'write'` or `'sync'`. |

Every inherited option behaves as it does in `@smart-state/vue`; its own site has [the long version](https://vue-smart-state.luigimicca.com/docs).
