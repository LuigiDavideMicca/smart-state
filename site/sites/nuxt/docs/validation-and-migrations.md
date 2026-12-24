---
title: Validation and migrations
description: "Treat cookies and storage as input: Standard Schema or parse, versioned migrations, merged defaults, and the payload."
group: Guides
order: 70
---

A stored value outlives the code that wrote it. The visitor can edit it in devtools, a cookie arrives with every request whatever it holds, and next month's deploy may want a different shape. `useSmartState` checks what it reads, upgrades what it can and falls back to the initial value for the rest, on the server and in the browser alike.

## Validate with a schema

Pass any [Standard Schema](https://standardschema.dev): Zod 4, Valibot, ArkType. It checks values read from storage, values from other tabs and the value in the Nuxt payload.

```ts title=app/composables/usePrefs.ts
import { z } from 'zod'

const Prefs = z.object({
  density: z.enum(['comfortable', 'compact']),
  perPage: z.number().int().min(10).max(100),
})

export const usePrefs = () =>
  useSmartState<z.infer<typeof Prefs>>({ density: 'comfortable', perPage: 20 }, {
    persist: true,
    storageKey: 'prefs',
    storage: useCookieStorage(),
    schema: Prefs,
  })
```

A cookie the schema rejects never reaches the render: the server renders the initial value, the rejection goes to `onError` (or a console warning), and the next write replaces the bad entry. Keep the schema synchronous for a value the server renders: an async one is still running when the HTML goes out, and it cannot check the payload, whose value is then ignored.

For a single value, a plain guard is enough. `parse` returns the value or throws:

```ts
parse: (v) => {
  if (v === 'light' || v === 'dark') return v
  throw new Error('not a theme')
}
```

When both are given, `schema` wins.

## Change the shape with a version

Give the stored shape a `version`, and bump it when the shape changes. `migrate` receives a value stored by an older version, with the version it came from, and returns the new shape, or `undefined` to drop it:

```ts
type PrefsV2 = { density: 'comfortable' | 'compact'; perPage: number }

const [prefs] = useSmartState<PrefsV2>({ density: 'comfortable', perPage: 20 }, {
  persist: true,
  storageKey: 'prefs',
  version: 2,
  migrate: (old, from) => {
    // version 1 stored { compact: boolean }
    if (from === 1) {
      const v1 = old as { compact?: boolean }
      return { density: v1.compact ? 'compact' : 'comfortable', perPage: 20 }
    }
    return undefined // anything older: start fresh
  },
})
```

- A value stored before you added `version` arrives as version `0`.
- Without a `migrate`, a value of another version is dropped and the initial value is used.
- The migrated value goes through `schema` or `parse` like any other, so the two work together: `migrate` upgrades, the schema checks the result.
- A value written by a **newer** version (you rolled a deploy back) is never passed to `migrate`. It is reported and left alone, and the initial value is used.

With several versions behind you, `migrations({ 2: (old) => …, 3: (old) => … })`, from `@smart-state/vue`, runs one step per version, in order.

With a `version`, the entry is stored in an envelope that carries it, `{"__vss":1,"value":"…","v":2}`, in cookies as in `localStorage`. The server writes the same envelope, so a cookie set during SSR is read back by the browser with its version.

## Add fields without a version

For a field added to an object, a version is more than you need. `mergeDefaults: true` spreads the stored object over the initial one, so a value stored before the field existed gets its default:

```ts
const [prefs] = useSmartState({ density: 'comfortable', perPage: 20, showAvatars: true }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true, // an old { density, perPage } gains showAvatars: true
})
```

The merge is shallow. Pass `mergeDeep` from `@smart-state/vue` for nested objects, or a function, `(stored, defaults) => merged`.

## The payload

The value in the Nuxt payload crossed the network too, so it is checked by `schema` or `parse` in the browser, like a stored value. It skips `version`, `migrate` and `mergeDefaults`: the server that wrote it runs the same code as the browser that reads it.

## Errors

Everything rejected (a schema failure, a value from a newer version, a `parse` that threw, unreadable JSON) is reported to `onError` with the `'read'` context, or as a console warning when there is no `onError`:

```ts
onError: (error, context) => {
  if (context === 'read') console.info('[prefs] stored value ignored', error)
}
```

The messages name the key, and read the same in every smart-state package: `schema validation failed for key "prefs": …`, `stored version 3 of key "prefs" is newer than version 2`.
