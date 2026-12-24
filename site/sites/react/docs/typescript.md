---
title: TypeScript and typed keys
description: Inference, options that make impossible states fail to compile, and typed keys via SmartStateRegistry.
group: Reference
order: 110
---

`@smart-state/react` is written in TypeScript with the strictest settings (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`) and ships type-level tests next to its runtime ones. The goal: a mistake in the options fails in your editor, not in your users' browsers.

## Inference

The type of a state is inferred from its initial value, or from the output of a `schema`. A union needs the generic, exactly as with `useState`:

```tsx
const [count, setCount] = useSmartState(0) // number
const [user] = useSmartState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const [theme] = useSmartState<'light' | 'dark'>('light') // a union needs the generic
const [otp] = useSmartState<{ code: string } | null>(null) // and so does null
```

## Impossible states don't compile

The options are a union: either the state persists, or it doesn't.

- `persist: true` *requires* `storageKey`.
- `ttl`, `syncTabs`, `serializer`, `version`, `migrate`, `storage`, `writeDebounce` and the other persistence options only exist alongside `persist`. Using them without it is a type error, not a runtime surprise.

```tsx
useSmartState(0, { persist: true }) // ❌ storageKey is missing
useSmartState(0, { ttl: 1000 }) // ❌ ttl needs persist
useSmartState(0, { persist: true, storageKey: 'n', ttl: 1000 }) // ✅
```

## Typed keys

The functions that take a key (`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `useSmartSelector` and `readSmartCookie`) accept any string and a generic. Declare your keys once, with declaration merging, and every one of them is typed without generics:

```ts title=src/smart-state.d.ts
import type { Cart } from './cart'

declare module '@smart-state/react' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Cart
  }
}
```

```ts
getSmartState('theme') // 'light' | 'dark' | undefined
setSmartState('theme', (current) => (current === 'dark' ? 'light' : 'dark')) // current: 'light' | 'dark'
useSmartSelector('cart', (cart) => cart?.items.length ?? 0) // cart: Cart | undefined
readSmartCookie(cookieHeader, 'theme') // 'light' | 'dark' | undefined
clearSmartState('cart') // the key autocompletes
```

The file must be a module, with at least one top-level `import` or `export`, for `declare module` to add to the package's types instead of replacing them. The `import type` above does that; `export {}` works too.

Keys that are not in the registry still work, with a generic, so the registry can grow one key at a time. That same fallback means a registered key written with a plain value of the wrong type is not rejected: `setSmartState('theme', 'blue')` resolves to the generic overload and compiles. Reads, selectors and updater functions are checked against the registry.

`useSmartState` itself takes its type from the initial value, not from the registry. To keep the two in line, wrap each key in a small hook that names the type once:

```tsx
export const useTheme = () =>
  useSmartState<SmartStateRegistry['theme']>('light', { persist: true, storageKey: 'theme' })
```

### One registry for both entries

`@smart-state/react` and `@smart-state/react/server` share one `SmartStateRegistry`, and so does every package of the family: augment `'@smart-state/react'` and `readSmartCookie` from `/server` is typed too. Still on `smart-state` 0.5? `declare module 'smart-state'` adds to the same interface; move it to the new name when you [migrate](/migrate).

## The exported types

Everything a wrapper needs is exported from `@smart-state/react`:

`SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `DecodeOptions<T>`, `SmartStateReturn<T>`, `SetSmartState<T>`, `SmartStateControls`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `StorageRef`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult` and the `SmartStateRegistry` interface. The [API reference](/docs/api#types) says what each one is.

## Writing a wrapper hook

```tsx title=usePersisted.ts
import { useSmartState, type PersistOptions } from '@smart-state/react'

export function usePersisted<T>(
  key: string,
  initial: T,
  options?: Omit<PersistOptions<T>, 'persist' | 'storageKey'>,
) {
  return useSmartState(initial, { ...options, persist: true, storageKey: key })
}
```
