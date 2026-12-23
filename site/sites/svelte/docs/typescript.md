---
title: TypeScript and typed keys
description: Inference, options that make impossible states fail to compile, store types and typed keys via SmartStateRegistry.
group: Reference
order: 110
---

`@smart-state/svelte` is written in TypeScript with strict settings and ships its types; type-level tests run next to the runtime ones. In `.svelte` files with `lang="ts"`, in `.svelte.ts` modules and in plain `.ts`, the types are the same.

## Inference

The type of a state comes from its initial value. A union, a nullable value or an empty array needs the generic:

```ts
const count = smartState(0) // SmartState<number>
const theme = smartState<'light' | 'dark'>('light')
const otp = smartState<{ code: string } | null>(null)
const cart = smartState<Item[]>([])
```

With a `schema`, give the generic the schema's output, `smartState<z.infer<typeof User>>(…)`, and the initial value and the schema are both checked against it.

Assigning `.current` is checked like any typed property: `theme.current = 'blue'` does not compile.

## Impossible options don't compile

The options are a union: either the state persists, or it does not.

- `persist: true` requires a `storageKey`.
- `storageKey`, `storageType`, `storage`, `syncTabs`, `ttl`, `writeDebounce`, `serializer`, `schema`, `parse`, `version`, `migrate` and `mergeDefaults` only exist next to `persist: true`.

```ts
smartState(0, { persist: true }) // ✕ storageKey is missing
smartState(0, { ttl: 1000 }) // ✕ ttl needs persist
smartState(0, { persist: true, storageKey: 'n', ttl: 1000 }) // ✓
```

`onError` is allowed on both sides.

## Typed keys

The functions that take a key (`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState` and `readSmartCookie`) accept any string and a generic. Declare your keys once in the `SmartStateRegistry` interface, and every one of them is typed:

```ts title=src/app.d.ts
import type { Item } from '$lib/cart'

declare global {
  namespace App {
    // interface Locals {}
    // interface PageData {}
  }
}

declare module '@smart-state/svelte' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Item[]
  }
}

export {}
```

```ts
getSmartState('theme') // 'light' | 'dark' | undefined, no generic
subscribeSmartState('cart', (items) => items.length) // items: Item[]
readSmartCookie(request.headers.get('cookie'), 'theme') // 'light' | 'dark' | undefined
```

The file must be a module, with an `import` or an `export {}`, for `declare module` to add to the package's interface rather than replace it. SvelteKit's `src/app.d.ts` already is one; in a Vite app, any `.d.ts` file under `src` with an `export {}` does the job.

Every package of the family re-exports the same interface, so augmenting `'@smart-state/svelte'` also types the keys for `@smart-state/core` calls in the same program.

Keys that are not in the registry still work with a generic, so the registry can grow one key at a time. That fallback has a cost: `setSmartState('theme', 'blue')` with a plain value matches the generic overload and compiles. Reads, listeners and updater functions are checked against the registry.

## Store types

A `SmartState<T>` is assignable to `Readable<T>` and `Writable<T>` from `svelte/store`, so it fits any function or library typed for stores:

```ts
import type { Writable } from 'svelte/store'

function bindToUrl(store: Writable<string>, param: string) {
  /* … */
}

bindToUrl(smartState('', { persist: true, storageKey: 'search' }), 'q')
```

## A typed wrapper

`PersistOptions<T>` is exported, so a helper of your own keeps the checks:

```ts title=src/lib/persisted.ts
import { smartState, type PersistOptions } from '@smart-state/svelte'

export function persisted<T>(
  key: string,
  initial: T,
  options: Omit<PersistOptions<T>, 'persist' | 'storageKey'> = {},
) {
  return smartState(initial, { ...options, persist: true, storageKey: key })
}

export const sidebar = persisted('sidebar', true, { syncTabs: true })
```

## The exported types

`SmartState<T>` (the class, also usable as a type), `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `DecodeOptions<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1` and `StandardSchemaResult`. [The API reference](/docs/api#types) says what each one is.
