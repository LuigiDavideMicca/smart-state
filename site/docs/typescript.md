---
title: TypeScript and typed keys
description: Inference, options that make impossible states fail to compile, and typed keys via SmartStateRegistry.
group: Reference
order: 200
---

Every package is written in TypeScript with strict settings, and ships type-level tests next to its runtime ones.

## Inference

The type of a state is inferred from its initial value, or from the output of a `schema`. A union needs the generic:

```tsx fw=react
const [count, setCount] = useSmartState(0) // number
const [user] = useSmartState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const [theme] = useSmartState<'light' | 'dark'>('light')
```

```ts fw=vue
const [count, setCount] = useState(0) // Ref<number>
const [user] = useState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const [theme] = useState<'light' | 'dark'>('light')
```

```tsx fw=solid
const [count, setCount] = createSmartState(0) // Accessor<number>
const [user] = createSmartState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const [theme] = createSmartState<'light' | 'dark'>('light')
```

```ts fw=svelte
const count = smartState(0) // SmartState<number>
const user = smartState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const theme = smartState<'light' | 'dark'>('light')
```

```ts fw=vanilla
const count = createSmartState(0) // SmartState<number>
const user = createSmartState(guest, { persist: true, storageKey: 'user', schema: User }) // the schema's output
const theme = createSmartState<'light' | 'dark'>('light')
```

## Impossible states don't compile

In the React, Solid, Svelte and vanilla packages the options are a union: either the state persists, or it doesn't.

- `persist: true` *requires* `storageKey`.
- `ttl`, `syncTabs`, `serializer`, `version`, `migrate`, `storage`, `writeDebounce` and the other persistence options only exist alongside `persist`. Using them without it is a type error, not a runtime surprise.

```ts
{ persist: true }                             // ❌ storageKey is missing
{ ttl: 1000 }                                 // ❌ ttl needs persist
{ persist: true, storageKey: 'n', ttl: 1000 } // ✅
```

Vue's options are one flat object, as they always were: `persist` is a boolean, the `storageKey` can be a ref or a getter, and a `persist` with an empty key warns at runtime.

## Typed keys

The functions that take a key (`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `loadSmartState`, the selectors and `readSmartCookie`) accept any string and a generic. Augment the registry once, with declaration merging, and every keyed API becomes typed. Augment the package you import: they all share one registry.

```ts fw=react
declare module '@smart-state/react' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Cart
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined, no generics needed
useSmartSelector('cart', (cart) => cart?.items.length ?? 0) // cart: Cart | undefined
```

```ts fw=vue
declare module '@smart-state/vue' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

readSmartCookie(cookieHeader, 'theme') // 'light' | 'dark' | undefined
```

```ts fw=nuxt
declare module '@smart-state/core' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}
```

```ts fw=solid
declare module '@smart-state/solid' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined
```

```ts fw=svelte
declare module '@smart-state/svelte' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined
```

```ts fw=vanilla
declare module '@smart-state/core' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined
```

Keys that are not in the registry still work, with a generic, so the registry can grow one key at a time. That same fallback means a registered key written with a plain value of the wrong type is not rejected: `setSmartState('theme', 'blue')` resolves to the generic overload and compiles. Reads, selectors and updater functions are checked against the registry.

Coming from `smart-state` 0.4? `declare module 'smart-state'` keeps working with the 0.5 compatibility release; move it to the new name when you [migrate](/migrate).

## Paths

`pick()` and `omit()` take the paths of the value's own fields, up to four levels deep, so a renamed field is a compile error:

```ts check
import { createSmartState, pick } from '@smart-state/core'

export const account = createSmartState(
  { user: { name: '', token: '' }, theme: 'light' },
  { persist: true, storageKey: 'account', partialize: pick('theme', 'user.name') }
)
```

## The exported types

Everything a wrapper needs is exported: `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `DecodeOptions<T>`, `SetSmartState<T>`, `SmartStateControls`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `StorageRef`, `SmartStateConfig`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult` and the `SmartStateRegistry` interface, plus each package's own (`SmartStateReturn<T>` in React, `UseStateOptions<T>` in Vue, `SmartSignal<T>` in Solid, `SmartState<T>` in Svelte and core). Each package's page in the [API reference](/docs/api) lists them.

```tsx
import { useSmartState, type PersistOptions } from '@smart-state/react'

export function usePersisted<T>(key: string, initial: T, options?: Omit<PersistOptions<T>, 'persist' | 'storageKey'>) {
  return useSmartState(initial, { ...options, persist: true, storageKey: key })
}
```
