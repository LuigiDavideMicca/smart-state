---
title: Validation and migrations
description: Validate stored values with Standard Schema or a parse function, upgrade old shapes with version and migrate, and fill new fields.
group: Guides
order: 50
---

What comes out of storage was not necessarily written by this release of your app, or by your app at all: users edit it, extensions touch it, old releases left their shapes in it. Treat it as input. Validate what you read, and upgrade what earlier releases stored instead of crashing on it.

## Standard Schema

`schema` takes any [Standard Schema](https://standardschema.dev) validator: Zod 4, Valibot, ArkType, or your own. A stored value that fails it reads as the initial value, a value from another tab that fails it is ignored, and either way the failure goes to `onError`.

```ts
import { z } from 'zod'
import { createSmartState } from '@smart-state/solid'

const User = z.object({ name: z.string(), plan: z.enum(['free', 'pro']) })
const guest: z.infer<typeof User> = { name: '', plan: 'free' }

const [user, setUser] = createSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User,
})
```

The schema runs on every read from storage and on every value that arrives from another tab. It may be async, and `migrate` too: the accessor then returns the initial value until the stored one has been checked. The package depends on no schema library; it carries the few lines of the Standard Schema interface it needs.

## A parse function

Without a schema library, `parse` does the same job with a function that returns the value or throws:

```ts
const [volume, setVolume] = createSmartState(50, {
  persist: true,
  storageKey: 'volume',
  parse: (v) => {
    if (typeof v !== 'number' || v < 0 || v > 100) throw new Error('not a volume')
    return v
  },
})
```

When both are given, `schema` wins and `parse` is not called.

## Versions and migrations

`version` labels the shape of the stored value. When the shape changes, bump it, and `migrate` upgrades what older releases wrote:

```ts
type Prefs = { theme: 'light' | 'dark'; density: 'compact' | 'normal' }

const [prefs, setPrefs] = createSmartState<Prefs>({ theme: 'light', density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
  version: 2,
  migrate: (old, fromVersion) => {
    // version 1 stored { theme, compact: boolean }
    if (fromVersion === 1) {
      const v1 = old as { theme: Prefs['theme']; compact: boolean }
      return { theme: v1.theme, density: v1.compact ? 'compact' : 'normal' }
    }
    return undefined // anything else: discard, use the initial value
  },
})
```

- `migrate(value, fromVersion)` receives the stored value and the version it was written with: `0` for a value stored before you set any `version`.
- Return the upgraded value, or `undefined` to discard it.
- A migrated value is **written back once**, with the new version and its original expiry, so the next load doesn't migrate it again. Other tabs migrate on their own.
- With a `version` and no `migrate`, values of an older version are discarded.

With several versions behind you, `migrations({ 2: (old) => …, 3: (old) => … })`, exported by the package, builds a `migrate` that runs one step per version, in order.

### A value from a newer release

Roll a release back, and storage may hold a value written by a newer version than the code now running. It is never passed to `migrate`, which only knows older shapes. The initial value is used, `onError` gets the error, and the stored entry is left alone until the user sets a new value, so rolling forward again finds it intact.

## The order of things

For every value read from storage or received from another tab:

1. The envelope is opened; an expired value stops here.
2. The `serializer` reads the string (JSON by default).
3. `migrate` runs, if the stored version differs from `version`.
4. `schema` runs, or `parse` when there is no schema.
5. `mergeDefaults` runs.

So the schema checks the shape of today's release, after older shapes have been upgraded to it.

## Defaults for new fields

Add a field to an object, and users who already have the old object stored won't have it. `mergeDefaults: true` merges the stored object over the initial one, `{ ...initial, ...stored }`, at the top level:

```ts
// stored { theme: 'dark' } reads as { theme: 'dark', density: 'normal' }
const [prefs, setPrefs] = createSmartState({ theme: 'light', density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true,
})
```

For a deeper merge, pass a function `(stored, defaults) => value`. It applies only when both the stored and the initial value are plain objects, after `migrate` and the schema.

## Reporting

Schema failures, newer versions, and errors thrown by `serializer`, `migrate` or `parse` all reach `onError(error, context)`, with `context` `'read'` for storage and `'sync'` for another tab. The state carries on: with the initial value after a failed read, with the value it had after a failed sync. Send them to your error tracker to see how much broken data is out there:

```ts
onError: (error, context) => reportError(error, { key: 'prefs', context })
```

A complete component with a schema, a version and a migration is in [the examples](/examples#a-versioned-shape-with-a-schema).
