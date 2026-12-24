---
title: TypeScript
description: Inferred and annotated states, the auto-imported types, typed keys, and the module options type.
group: Reference
order: 100
---

Everything is typed, and the types are auto-imported along with the composables, so most files need no import at all.

## Inference

The state's type comes from the initial value:

```ts
const [count, setCount] = useSmartState(0)        // Ref<number>
const [prefs] = useSmartState({ compact: false }) // Ref<{ compact: boolean }>
```

Annotate it when the initial value is narrower than the state: a union, `null` for "nothing yet", an empty array:

```ts
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage(),
})

const [code] = useSmartState<string | null>(null)
const [items] = useSmartState<Item[]>([]) // a bare [] is never[]
```

Without the annotation, a bare `'light'` would be inferred as `string`, and `setTheme('sepia')` would compile.

## Schemas and the state's type

A `schema` has to produce the state's type, so a schema and an annotation that disagree are a compile error. Derive one from the other:

```ts
import { z } from 'zod'

const Prefs = z.object({ theme: z.enum(['light', 'dark']), fontSize: z.number() })

const [prefs] = useSmartState<z.infer<typeof Prefs>>({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  schema: Prefs,
})
```

## Auto-imported types

These are available without an import, like the composables:

| Type | What it is |
| --- | --- |
| `UseSmartStateOptions<T>` | The options of `useSmartState`: `@smart-state/vue`'s, plus `payloadKey`. |
| `StorageLike` | `getItem`, `setItem`, `removeItem`: what `storage` takes, and what `useCookieStorage()` returns. |
| `CookieStorageOptions` | `days`, `maxAge`, `path`, `domain`, `sameSite`, `secure`, `partitioned`. |
| `StandardSchemaV1` | The Standard Schema interface a `schema` implements. |
| `SetState<T>` | `(next: T \| ((current: T) => T)) => void`. |
| `UseStateControls` | `reset`, `clear`, `flush`, `hydrated`, `onHydrated`, `whenHydrated`, `rehydrate`, `persistent`. |

## Your own composables

A composable of your own can take options and pass them through:

```ts title=app/composables/useDraft.ts
export function useDraft(id: string, options: UseSmartStateOptions<string> = {}) {
  return useSmartState('', {
    persist: true,
    storageKey: `draft:${id}`,
    writeDebounce: 300,
    ...options,
  })
}
```

Keeping each key's call in one composable is also the simplest way to give every call for that key the same options, which [one state per key](/docs/payload-and-hydration#one-state-per-key) asks for.

## Typed keys

The smart-state family keeps a registry of keys and their types, `SmartStateRegistry`, in `@smart-state/core`. Augment it once, and the functions that take a key are typed by it. In a Nuxt app the one you meet is `readSmartCookie`, in server routes:

```ts title=shared/types/smart-state.d.ts
import '@smart-state/core'

declare module '@smart-state/core' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    consent: 'all' | 'essential' | null
  }
}
```

```ts title=server/api/theme.get.ts
import { readSmartCookie } from '@smart-state/core'

export default defineEventHandler((event) => {
  // 'light' | 'dark' | undefined, no generic needed
  return readSmartCookie(getRequestHeader(event, 'cookie'), 'theme')
})
```

Put the file in `shared/`, which Nuxt 4 type-checks for both the app and the server. `@smart-state/core` is installed with the module; add it to your own `package.json` to import it under a strict package manager. The same registry can type your keyed composables, so a key and its value type are written in one place. [Examples](/examples#typed-keys) has the full recipe.

## The module options

The `smartState` key of `nuxt.config` is typed by the module. Its type is exported as `ModuleOptions`:

```ts
import type { ModuleOptions } from '@smart-state/nuxt'

const smartState: ModuleOptions = {
  defaults: { persist: true, syncTabs: 'broadcast' },
  cookie: { sameSite: 'strict' },
}
```

`defaults` takes only the options that are plain values; a function or a schema there is a type error. See [Module options](/docs/module-options).
