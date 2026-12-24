---
title: Validation and migrations
description: "Standard Schema validation, versioned migrations and defaults for new fields: treat storage as untrusted input."
group: Guides
order: 50
---

Whatever is in storage was written by an older release of your app, by another tab, or by a user with the devtools open. Treat it as input: validate it on the way in, and upgrade the shapes older releases stored instead of crashing on them.

## Standard Schema

Pass `schema` any [Standard Schema](https://standardschema.dev) validator: Zod 4, Valibot, ArkType, or your own. Invalid data falls back to the initial value and is reported to `onError`.

```ts title=src/lib/user.ts
import { z } from 'zod'
import { smartState } from '@smart-state/svelte'

const User = z.object({
  name: z.string(),
  plan: z.enum(['free', 'pro']),
})

export const user = smartState<z.infer<typeof User>>(
  { name: '', plan: 'free' },
  { persist: true, storageKey: 'user', schema: User },
)
```

The schema runs on every value read from storage and on every value that arrives from another tab, after `migrate`. It does not run on what you assign: your own code is typed already. A schema may be async, and `migrate` too: `.current` is then the initial value until the stored one has been checked.

The package does not depend on any schema library. It carries the few lines of the Standard Schema interface it needs.

## A parse function

No schema library in the project? `parse` takes any `(value: unknown) => T` that returns the value or throws:

```ts
const volume = smartState(50, {
  persist: true,
  storageKey: 'volume',
  parse: (v) => {
    if (typeof v !== 'number' || v < 0 || v > 100) throw new Error('bad volume')
    return v
  },
})
```

When both are given, `schema` wins and `parse` is ignored.

## Versions and migrations

`version` labels the shape of what you store. When the shape changes, bump it, and `migrate` upgrades what earlier releases wrote:

```ts title=src/lib/settings.ts
import { z } from 'zod'
import { smartState } from '@smart-state/svelte'

const Settings = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  density: z.enum(['compact', 'comfortable']),
})
type Settings = z.infer<typeof Settings>

// version 1 stored { dark: boolean, compact: boolean }
type SettingsV1 = { dark: boolean; compact: boolean }

export const settings = smartState<Settings>(
  { theme: 'system', density: 'comfortable' },
  {
    persist: true,
    storageKey: 'settings',
    version: 2,
    schema: Settings,
    migrate: (old, fromVersion) => {
      if (fromVersion !== 1) return undefined // unknown: start from the defaults
      const v1 = old as SettingsV1
      return { theme: v1.dark ? 'dark' : 'light', density: v1.compact ? 'compact' : 'comfortable' }
    },
  },
)
```

- `migrate(value, fromVersion)` gets the stored value and the version it was written with: `0` for a value stored without one. Return the upgraded value, or `undefined` to discard it and use the initial value.
- The migrated value is **written back once**, with the new version and its original `ttl` deadline, so the next load does not migrate it again. That happens in the browser only.
- With a `version` and no `migrate`, a value from an older version is discarded.
- The schema runs after `migrate`, so it checks the upgraded value, not the old one.

With several versions behind you, `migrations({ 2: (old) => …, 3: (old) => … })`, exported by the package, builds a `migrate` that runs one step per version, in order.

### A value from a newer release

A value stored with a higher `version` than the app's, after a rollback for example, is never passed to `migrate`: `migrate` only knows the past. The initial value is used, `onError` receives the error, and the stored entry is left as it is until the user sets a new value, so rolling forward again finds it intact.

## New fields: mergeDefaults

Added a field to a stored object? Values stored before the release do not have it. `mergeDefaults: true` merges the stored object over the initial one, `{ ...initial, ...stored }`, at the top level:

```ts
// initial value: { theme: 'system', density: 'comfortable', sidebar: true }
// stored before the release: { theme: 'dark', density: 'compact' }
const settings = smartState(
  { theme: 'system', density: 'comfortable', sidebar: true },
  { persist: true, storageKey: 'settings', mergeDefaults: true },
)
// settings.current: { theme: 'dark', density: 'compact', sidebar: true }
```

For anything deeper, pass a function `(stored, defaults) => value`. It applies only when both sides are plain objects, and runs after `migrate` and the schema. A new optional field rarely needs a new version: `mergeDefaults` covers it.

## The order of things

For every value read from storage or received from another tab:

1. the envelope is opened, and an expired value is dropped;
2. the `serializer` reads the string (JSON by default);
3. `migrate` runs, when the stored version differs from `version`;
4. `schema` runs, or `parse` when there is no schema;
5. `mergeDefaults` fills in missing fields.

[`readSmartCookie`](/docs/sveltekit#the-cookie-recipe) runs steps 1 to 4 on the server. Pass it the same `serializer`, `version`, `migrate` and `schema`, and a server load reads exactly what the browser would.
