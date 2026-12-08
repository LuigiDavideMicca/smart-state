`smart-state` is written in TypeScript with the strictest settings — `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` — and ships type-level tests next to its runtime ones.

## Inference

The type of the state is inferred from the initial value, or from the output of a `schema`:

```tsx
const [count, setCount] = useSmartState(0)               // number
const [user] = useSmartState(guest, { persist: true, storageKey: 'user', schema: User })
//     ^ z.output<typeof User>
const [theme] = useSmartState<'light' | 'dark'>('light') // a union needs the generic
```

## Impossible states don't compile

The options are a union: either the state persists, or it doesn't.

- `persist: true` *requires* `storageKey`.
- `ttl`, `syncTabs`, `serializer`, `version`, `migrate`, `storage`, `writeDebounce` and the other persistence options only exist alongside `persist`. Using them without it is a type error, not a runtime surprise.

```tsx
useSmartState(0, { persist: true })        // ❌ storageKey is missing
useSmartState(0, { ttl: 1000 })            // ❌ ttl needs persist
useSmartState(0, { persist: true, storageKey: 'n', ttl: 1000 }) // ✅
```

## Typed keys

The functions that take a key — `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `useSmartSelector` and `readSmartCookie` — accept any string and a generic. Augment the registry once, with declaration merging, and every keyed API becomes fully typed:

```ts
declare module 'smart-state' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Cart
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined — no generics needed
setSmartState('theme', (current) => (current === 'dark' ? 'light' : 'dark')) // current: 'light' | 'dark'
useSmartSelector('cart', (cart) => cart?.items.length ?? 0) // cart: Cart | undefined
```

Keys that are not in the registry still work, with a generic, so the registry can grow one key at a time. That same fallback means a registered key written with a plain value of the wrong type is not rejected yet in 0.4.0: `setSmartState('theme', 'blue')` resolves to the generic overload and compiles. Reads, selectors and updater functions are checked against the registry.

## The exported types

Everything a wrapper needs is exported: `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `DecodeOptions<T>`, `SmartStateReturn<T>`, `SetSmartState<T>`, `SmartStateControls`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1` and `StandardSchemaResult`, and the `SmartStateRegistry` interface. They are listed in the [API reference](/docs/api#types).

```tsx
import { useSmartState, type PersistOptions } from 'smart-state'

export function usePersisted<T>(key: string, initial: T, options?: Omit<PersistOptions<T>, 'persist' | 'storageKey'>) {
  return useSmartState(initial, { ...options, persist: true, storageKey: key })
}
```
