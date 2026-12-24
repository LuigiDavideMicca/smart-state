---
title: Validation and migrations
description: "Standard Schema validation, versioned migrations and defaults for new fields: storage is untrusted input."
group: Features
order: 50
---

Storage data is user-editable, and it survives your releases. Treat it as untrusted input: validate what you read, and upgrade what older releases wrote instead of crashing on it.

## Standard Schema

Hand `schema` any [Standard Schema](https://standardschema.dev) validator — Zod 4, Valibot, ArkType, or your own — and anything invalid falls back to the initial value and is reported to `onError`:

```ts
import { z } from 'zod'

const User = z.object({ name: z.string(), plan: z.enum(['free', 'pro']) })

// the same options object in every package
const options = {
  persist: true,
  storageKey: 'user',
  schema: User, // the value's type follows the schema's output
} as const
```

The schema runs on every read and on every message from another tab, after `migrate`. A schema may be async (and `migrate` too): the stored value then arrives once it has settled, as with an [async storage](/docs/async-storage).

No package depends on a schema library: it vendors the few lines of the Standard Schema interface it needs.

## Or a plain function

No schema library? `parse` does the same job with any `(value: unknown) => T` that throws on bad data:

```ts
{
  persist: true,
  storageKey: 'volume',
  parse: (v: unknown) => {
    if (typeof v !== 'number' || v < 0 || v > 100) throw new Error('bad volume')
    return v
  },
}
```

When both are given, `schema` wins and `parse` is ignored.

## Versions and migrations

`version` labels the shape of the persisted value. Bump it when the shape changes, and `migrate` upgrades what earlier releases stored:

```ts
{
  persist: true,
  storageKey: 'user',
  schema: User,
  version: 2,
  migrate: (old: unknown, fromVersion: number) =>
    fromVersion === 1 ? upgradeV1(old) : undefined, // undefined = discard
}
```

- `migrate(value, fromVersion)` gets the stored value and the version it was written with (`0` for a value written without a version). Return the upgraded value, or `undefined` to discard it and use the initial value.
- A migrated value is **written back once**, with the new `version` and its original expiry, so it is not migrated again on every load. That happens in the browser only, and only when storage is available.
- With a `version` and no `migrate`, a value of an older version is discarded.

### One step per version

After a few releases, `migrate` has to bring every old version to the current one. `migrations()` builds it from steps, each one turning the shape of the version before into its own:

```ts
import { migrations } from '@smart-state/core' // or from your framework's package

{
  persist: true,
  storageKey: 'user',
  version: 3,
  migrate: migrations({
    2: (old) => ({ ...old, plan: 'free' }), // from 1 to 2
    3: ({ name, ...rest }) => ({ ...rest, fullName: name }), // from 2 to 3
  }),
}
```

The steps run in order, from the stored version up. A version with no step keeps the shape it had.

### A value from the future

A value stored with a *newer* `version` than the app's — say, after rolling back a release — is never passed to `migrate`. The initial value is used, `onError` receives the error (`'read'`, or `'sync'` when it came from another tab), and the stored data is left untouched until the user sets a new value, so rolling forward again finds it intact.

## The order of things

For every value read from storage or received from another tab:

1. the envelope is opened, and an expired value is dropped;
2. the `serializer` reads the raw string (JSON by default);
3. `migrate` runs if the stored version differs from `version`;
4. `schema` runs, or `parse` if there is no schema;
5. `mergeDefaults` runs.

## Defaults for new fields

Shipped a new field? Old stored objects don't have it. `mergeDefaults: true` shallow-merges the stored object over your defaults — `{ ...defaults, ...stored }`, top level only — pass `mergeDeep`, exported by every package, to merge nested objects too, or your own `(stored, defaults) => T`:

```ts
// initial value: { theme: 'light', density: 'normal' }
{
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true, // stored { theme: 'dark' } reads as { theme: 'dark', density: 'normal' }
}
```

It applies only when both sides are plain objects, and runs after `parse`, `schema` and `migrate`.
