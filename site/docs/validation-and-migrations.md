Storage data is user-editable, and it survives your releases. Treat it as untrusted input: validate what you read, and upgrade what older releases wrote instead of crashing on it.

## Standard Schema

Hand `schema` any [Standard Schema](https://standardschema.dev) validator — Zod 4, Valibot, ArkType, or your own — and anything invalid falls back to the initial value and is reported to `onError`:

```tsx
import { z } from 'zod'

const User = z.object({ name: z.string(), plan: z.enum(['free', 'pro']) })

const [user, setUser] = useSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User // T is inferred from the schema output
})
```

The schema runs on every read and on every message from another tab, after `migrate`. Validation is synchronous by design: an async schema is rejected at runtime with a `console.error`, and the initial value is used.

`smart-state` does not depend on any schema library: it vendors the few lines of the Standard Schema interface it needs.

## Or a plain function

No schema library? `parse` does the same job with any `(value: unknown) => T` that throws on bad data:

```tsx
useSmartState(0, {
  persist: true,
  storageKey: 'volume',
  parse: (v) => {
    if (typeof v !== 'number' || v < 0 || v > 100) throw new Error('bad volume')
    return v
  }
})
```

When both are given, `schema` wins and `parse` is ignored.

## Versions and migrations

`version` labels the shape of the persisted value. Bump it when the shape changes, and `migrate` upgrades what earlier releases stored:

```tsx
const [user, setUser] = useSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User,
  version: 2,
  migrate: (old, fromVersion) =>
    fromVersion === 1 ? upgradeV1(old) : undefined // undefined = discard
})
```

- `migrate(value, fromVersion)` gets the stored value and the version it was written with (`0` for a value written without a version). Return the upgraded value, or `undefined` to discard it and use the initial value.
- A migrated value is **written back once**, with the new `version` and its original expiry, so it is not migrated again on every load. That happens in the browser only, and only when storage is available.
- With a `version` and no `migrate`, a value of an older version is discarded.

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

Shipped a new field? Old stored objects don't have it. `mergeDefaults: true` shallow-merges the stored object over your defaults — `{ ...defaults, ...stored }`, top level only — or pass `(stored, defaults) => T` for anything deeper:

```tsx
useSmartState({ theme: 'light', density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true // stored { theme: 'dark' } hydrates as { theme: 'dark', density: 'normal' }
})
```

It applies only when both sides are plain objects, and runs after `parse`, `schema` and `migrate`.
