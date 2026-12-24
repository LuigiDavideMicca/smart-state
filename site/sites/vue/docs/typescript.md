---
title: TypeScript
description: Inference, annotating wide values, schemas that must match the state, typed keys and the exported types.
group: Reference
order: 110
---

`@smart-state/vue` is written in strict TypeScript and ships its types: no `@types` package to install. Type-level tests run next to the runtime ones.

## Inference

The state's type is inferred from the initial value:

```ts
const [count, setCount] = useState(0) // Ref<number>, SetState<number>
const [user] = useState({ name: 'Ada', admin: false }) // Ref<{ name: string; admin: boolean }>
```

The state is `Ref<UnwrapRef<T>>`, as `ref()` would give you, so a ref nested inside an object is unwrapped the same way.

## When to annotate

Pass the type parameter when the initial value says less than the state can hold:

```ts
// a bare [] is never[]
const [cart] = useState<Item[]>([])

// a literal widens to string: 'dark' would be allowed, and so would 'nope'
const [theme, setTheme] = useState<'light' | 'dark'>('light')
setTheme('blue') // compile error

// null now, a string later
const [code] = useState<string | null>(null)
```

## Schemas and parse must produce the state

`schema` is a `StandardSchemaV1<unknown, T>` and `parse` is `(value: unknown) => T`, where `T` is the state's type. A schema whose output does not match the state is a compile error, so the validation and the type cannot drift apart:

```ts
const Prefs = z.object({ theme: z.enum(['light', 'dark']), fontSize: z.number() })

const [prefs] = useState<z.infer<typeof Prefs>>({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  schema: Prefs
})
```

Annotate the state from the schema, as above, when the initial value is wider than the schema: without it, `theme` would be a `string`.

`migrate` returns `T | undefined`, and `mergeDefaults`, as a function, takes and returns `T`.

## A reactive key

`useState` takes `UseStateReactiveOptions<T>`, where `storageKey` is a `StorageKeySource`: a string, a `Ref<string>`, a `ComputedRef<string>` or a getter. Options typed as `UseStateOptions<T>`, with a plain string key, are accepted too. See [a key that changes](/docs/reactive-key).

The options are one flat object: `persist` is a plain boolean, and a `persist` with an empty key warns at runtime rather than failing to compile. The React, Solid and Svelte packages type that case away; a key that can be a ref or a getter is the reason Vue does not.

## Typed keys

Declare your keys and their types once, in the `SmartStateRegistry` interface, and `readSmartCookie` knows them:

```ts title=src/smart-state.d.ts
import '@smart-state/vue'

declare module '@smart-state/vue' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Item[]
  }
}
```

```ts
readSmartCookie(cookieHeader, 'theme') // 'light' | 'dark' | undefined, no generic needed
```

The registry is shared by the whole family: the by-key functions of `@smart-state/core` read it too. `useState` itself takes its type from the initial value, so to tie your components to the registry, wrap it once:

```ts title=src/useKey.ts
import { useState, type SmartStateRegistry, type UseStateOptions } from '@smart-state/vue'

type Key = keyof SmartStateRegistry & string

export function useKey<K extends Key>(
  key: K,
  initial: SmartStateRegistry[K],
  options: Omit<UseStateOptions<SmartStateRegistry[K]>, 'persist' | 'storageKey'> = {}
) {
  return useState<SmartStateRegistry[K]>(initial, { ...options, persist: true, storageKey: key })
}

// useKey('theme', 'light') is a Ref<'light' | 'dark'>; useKey('theme', 'blue') does not compile
```

## Reusable options

The option types are exported, so a set of options can be written once, typed:

```ts
import { useState, type UseStateOptions } from '@smart-state/vue'

const persisted = <T>(storageKey: string): UseStateOptions<T> => ({
  persist: true,
  storageKey,
  syncTabs: true,
  onError: (error, context) => console.error(`${storageKey}: ${context}`, error)
})

const [theme] = useState<'light' | 'dark'>('light', persisted('theme'))
```

## The exported types

| Type | What it is |
| --- | --- |
| `UseStateOptions<T>` | The options, with a string `storageKey`. |
| `UseStateReactiveOptions<T>` | The options `useState` takes: a `storageKey` that can also be reactive. |
| `StorageKeySource` | `string \| Ref<string> \| ComputedRef<string> \| (() => string)` |
| `UseStateReturn<T>` | `[Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]` |
| `SetState<T>` | `(next: T \| ((current: T) => T)) => void` |
| `UseStateControls` | `reset`, `clear`, `flush`, `hydrated`, `onHydrated`, `whenHydrated`, `rehydrate`, `persistent` |
| `AsyncStorageLike` | `getItem`, `setItem` and `removeItem`, sync or async, and an optional `name`: what `storage` takes. |
| `StorageLike` | The same, synchronous only. |
| `Serializer<T>` | `{ read(raw: string): T; write(value: T): string }` |
| `StandardSchemaV1<Input, Output>` | The Standard Schema v1 interface. |
| `StandardSchemaResult<Output>` | What a schema's `validate` returns. |
| `CookieStorageOptions` | The options of `cookieStorage()`. |
| `DecodeOptions<T>` | The options that decode a stored string: `serializer`, `parse`, `schema`, `version`, `migrate`, and `onError`. |
| `SmartStateRegistry` | The interface you augment for [typed keys](#typed-keys). |

Every one is in the [API reference](/docs/api#types).
