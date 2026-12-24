---
title: TypeScript and typed keys
description: Inference, options that don't compile when they make no sense, typed keys with SmartStateRegistry, and every exported type.
group: Reference
order: 100
---

The package is written in TypeScript with strict settings and ships its types. Its type-level tests run next to the runtime ones, so the types on this page are checked on every build.

## Inference

The type of a state comes from its initial value, or from a `schema`'s output. A union needs the generic, as with `createSignal`:

```ts
const [count, setCount] = createSmartState(0) // Accessor<number>
const [user] = createSmartState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const [theme, setTheme] = createSmartState<'light' | 'dark'>('light')

setTheme('blue') // error: not a theme
```

The whole tuple is `SmartSignal<T>`: `[Accessor<T>, SetSmartState<T>, SmartStateControls]`. `Accessor` is Solid's own type, so the accessor goes anywhere a signal does: a prop typed `Accessor<T>`, `createMemo`, `on(...)`.

## Options that don't compile

The options are a union: either the state persists, or it doesn't.

- `persist: true` requires a `storageKey`.
- `ttl`, `syncTabs`, `storageType`, `storage`, `writeDebounce`, `serializer`, `schema`, `parse`, `version`, `migrate` and `mergeDefaults` exist only next to `persist: true`.

```ts
createSmartState(0, { persist: true }) // error: storageKey is missing
createSmartState(0, { ttl: 1000 }) // error: ttl needs persist
createSmartState(0, { persist: true, storageKey: 'n', ttl: 1000 }) // fine
```

A mistake that would have failed quietly at runtime fails in your editor.

## Typed keys

The functions that take a key (`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState` and `readSmartCookie`) accept any string with a generic. Declare your keys once, and they are typed without one:

```ts title=src/smart-state.d.ts
import '@smart-state/solid'

declare module '@smart-state/solid' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Array<{ id: string; qty: number }>
  }
}
```

```ts
getSmartState('theme') // 'light' | 'dark' | undefined
readSmartCookie(cookies, 'theme') // 'light' | 'dark' | undefined
subscribeSmartState('cart', (cart) => cart.length) // cart: Array<{ id: string; qty: number }>
setSmartState('theme', (t) => (t === 'light' ? 'dark' : 'light')) // t: 'light' | 'dark'
```

`SmartStateRegistry` is one interface for the whole family: augmenting `'@smart-state/solid'` or `'@smart-state/core'` is the same thing.

The registry types the by-key functions; `createSmartState` still takes its type from its initial value and its generic. Keys left out of the registry keep working with a generic, so the registry can grow one key at a time. The same fallback means a plain value of the wrong type is not caught: `setSmartState('theme', 'blue')` resolves to the generic overload and compiles. Reads, listeners and updaters are checked.

## Wrapping it

`PersistOptions<T>` is exported, so a helper of your own keeps the checks:

```ts title=src/lib/persisted.ts
import { createSmartState, type PersistOptions } from '@smart-state/solid'

export function createPersisted<T>(
  key: string,
  initial: T,
  options?: Omit<PersistOptions<T>, 'persist' | 'storageKey'>,
) {
  return createSmartState(initial, { ...options, persist: true, storageKey: key })
}

const [volume, setVolume] = createPersisted('volume', 50, { syncTabs: true })
```

## The exported types

| Type | What it is |
| --- | --- |
| `SmartSignal<T>` | What `createSmartState` returns: `[Accessor<T>, SetSmartState<T>, SmartStateControls]`. |
| `SmartStateOptions<T>` | `PersistOptions<T> \| EphemeralOptions`. |
| `PersistOptions<T>` | The options with `persist: true`. |
| `EphemeralOptions` | The options without persistence: `persist?: false` and `onError`. |
| `DecodeOptions<T>` | `serializer`, `parse`, `schema`, `version`, `migrate`: what `readSmartCookie` takes. |
| `SetSmartState<T>` | `(next: T \| ((current: T) => T)) => void`. |
| `SmartStateControls` | `reset`, `clear`, `flush`, `hydrated`, `onHydrated`, `whenHydrated`, `rehydrate`, `persistent`. |
| `SmartStateRegistry` | The interface to augment for typed keys. |
| `Serializer<T>` | `{ read(raw: string): T; write(value: T): string }`. |
| `AsyncStorageLike` | `getItem`, `setItem`, `removeItem`, sync or async, and an optional `name`: what `storage` takes. |
| `StorageLike` | The same, synchronous only. |
| `CookieStorageOptions` | `days`, `path`, `domain`, `sameSite`, `secure`. |
| `StandardSchemaV1`, `StandardSchemaResult` | The Standard Schema interface, for validators of your own. |
