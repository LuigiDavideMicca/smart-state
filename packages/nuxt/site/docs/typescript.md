Everything is typed, and the types are auto-imported along with the composables.

## Inference

The state's type comes from the initial value:

```ts
const [count, setCount] = useSmartState(0)        // Ref<number>
const [prefs] = useSmartState({ compact: false }) // Ref<{ compact: boolean }>
```

Annotate it when the initial value is narrower than the state — a union, `null` for "nothing yet", an empty array:

```ts
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage()
})

const [code] = useSmartState<string | null>(null)
const [items] = useSmartState<Item[]>([]) // a bare [] is never[]
```

Without the annotation, a bare `'light'` would be inferred as `string`, and `setTheme('sepia')` would compile.

## Schemas and the state's type

A `schema` has to produce the state's type, so a schema and an annotation that disagree are a compile error:

```ts
import { z } from 'zod'

const Prefs = z.object({ theme: z.enum(['light', 'dark']), fontSize: z.number() })

const [prefs] = useSmartState<z.infer<typeof Prefs>>({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  schema: Prefs
})
```

## Auto-imported types

These are available without an import, like the composables:

| Type | What it is |
| --- | --- |
| `UseSmartStateOptions<T>` | The options of `useSmartState`: vue-smart-state's, with a string `storageKey` and `payloadKey`. |
| `StorageLike` | `getItem`, `setItem`, `removeItem`: what `storage` takes, and what `useCookieStorage()` returns. |
| `CookieStorageOptions` | `days`, `path`, `domain`, `sameSite`, `secure`. |
| `StandardSchemaV1` | The Standard Schema interface a `schema` implements. |
| `SetState<T>` | `(next: T \| ((current: T) => T)) => void`. |
| `UseStateControls` | `{ reset, clear, flush }`. |

A composable of your own can take options and pass them through:

```ts
// composables/useDraft.ts
export function useDraft(id: string, options: UseSmartStateOptions<string> = {}) {
  return useSmartState('', { persist: true, storageKey: `draft:${id}`, writeDebounce: 300, ...options })
}
```

## The module options

The type of the `smartState` key of `nuxt.config` is exported from the package as `ModuleOptions`:

```ts
import type { ModuleOptions } from 'nuxt-smart-state'

const smartState: ModuleOptions = {
  defaults: { persist: true, syncTabs: 'broadcast' },
  cookie: { sameSite: 'strict' }
}
```

`defaults` takes only the options that are plain values; a function or a schema there is a type error. See [Module options](/docs/module-options).
