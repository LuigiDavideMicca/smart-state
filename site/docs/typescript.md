`vue-smart-state` is written in TypeScript, and its types are bundled with it: no `@types` package to install.

## Inference

The state's type is inferred from the initial value:

```ts
const [count, setCount] = useState(0) // Ref<number>, SetState<number>
const [user] = useState({ name: 'Alice', admin: false }) // Ref<{ name: string; admin: boolean }>
```

The state is `Ref<UnwrapRef<T>>`, as `ref()` would give you, so a nested ref inside an object is unwrapped the same way.

## When to annotate

Pass the type parameter when the initial value says less than the state can hold.

```ts
// a bare [] is never[]
const [cart] = useState<Item[]>([])

// a literal is widened to string: 'dark' would be allowed, and so would 'nope'
const [theme] = useState<'light' | 'dark'>('light')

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

`useState` takes `UseStateReactiveOptions<T>`, where `storageKey` is a `StorageKeySource`: a string, a `Ref<string>`, a `ComputedRef<string>` or a getter. Options you typed as `UseStateOptions<T>`, with a plain string key, are accepted too. See [a key that changes](/docs/reactive-key).

## Reusable options

The option types are exported, so a set of options can be written once and typed:

```ts
import { useState, type UseStateOptions } from 'vue-smart-state'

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
| `UseStateControls` | `{ reset, clear, flush }` |
| `StorageLike` | `getItem`, `setItem` and `removeItem`, synchronous. |
| `Serializer<T>` | `{ read(raw: string): T; write(value: T): string }` |
| `StandardSchemaV1<Input, Output>` | The Standard Schema v1 interface, vendored. |
| `StandardSchemaResult<Output>` | What a schema's `validate` returns. |
| `CookieStorageOptions` | The options of `cookieStorage()`. |
| `DecodeOptions<T>` | The options of `readSmartCookie`: `serializer`, `parse`, `schema`, `version`, `migrate`, `onError`. |

Every one is in the [API reference](/docs/api).
