---
title: Validation and migrations
description: Validate stored values with Zod, Valibot or ArkType, upgrade old shapes with versioned migrations, and add defaults for new fields.
group: Guides
order: 40
---

Whatever is in `localStorage` was written by an older release of your app, by a browser extension, or by a user poking at DevTools. Your component's types say nothing about it. Treat storage as untrusted input: validate what you read, and upgrade what older releases wrote instead of crashing on it in render.

## Standard Schema

Give `schema` any [Standard Schema](https://standardschema.dev) validator (Zod 4, Valibot, ArkType, or your own) and anything invalid falls back to the initial value and is reported to `onError`:

```tsx
import { z } from 'zod'
import { useSmartState } from '@smart-state/react'

const User = z.object({ name: z.string(), plan: z.enum(['free', 'pro']) })
const guest: z.infer<typeof User> = { name: 'Guest', plan: 'free' }

const [user, setUser] = useSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User, // the state is typed by the schema's output
})
```

The schema runs on every read from storage and on every value from another tab. A schema may be async, and `migrate` too: the component then shows the initial value until the stored one has been checked, as with an [async storage](https://smart-state.luigimicca.com/docs/async-storage).

`@smart-state/react` depends on no schema library. It carries the few lines of the Standard Schema interface it needs, so Zod or Valibot stay your choice and your bundle.

## Or a plain function

No schema library? `parse` does the same job with any `(value: unknown) => T` that throws on bad data:

```tsx
useSmartState(50, {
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

`version` labels the shape of the stored value. Bump it when the shape changes, and `migrate` upgrades what earlier releases left behind:

```tsx
const [user, setUser] = useSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User,
  version: 2,
  migrate: (old, fromVersion) =>
    fromVersion === 1 ? upgradeV1(old) : undefined, // undefined: discard it
})
```

- `migrate(value, fromVersion)` gets the stored value and the version it was written with: `0` for a value stored without a version. Return the upgraded value, or `undefined` to discard it and start from the initial value.
- A migrated value is **written back once**, with the new `version` and its original expiry, so the next load does not migrate it again. That happens in the browser, when storage is available.
- With a `version` and no `migrate`, a value of another, older version is discarded.
- The schema checks what `migrate` returns, so a migration that gets a shape wrong falls back to the initial value instead of reaching your components.

With several versions behind you, `migrations()` runs one step per version, in order:

```tsx
import { migrations } from '@smart-state/react'

migrate: migrations({
  2: (old) => ({ ...old, plan: 'free' }), // from 1 to 2
  3: ({ name, ...rest }) => ({ ...rest, fullName: name }), // from 2 to 3
})
```

### A value from the future

A value stored with a *newer* `version` than the app's (after rolling back a deploy, say) is never passed to `migrate`, which only knows older shapes. The initial value is used, `onError` gets the error (`'read'`, or `'sync'` when it came from another tab), and the stored data stays untouched until the user sets a new value. Roll forward again and it is still there.

## The order of things

For every value read from storage or received from another tab:

1. the envelope is opened, and an expired value is dropped;
2. the `serializer` reads the raw string (JSON by default);
3. `migrate` runs if the stored version differs from `version`;
4. `schema` runs, or `parse` if there is no schema;
5. `mergeDefaults` runs.

## Defaults for new fields

You add a field to a settings object, and every user who saved settings before has an object without it. `mergeDefaults: true` merges the stored object over your defaults, `{ ...defaults, ...stored }`, top level only. For nested objects, pass `mergeDeep`; for anything else, `(stored, defaults) => T`:

```tsx
useSmartState({ theme: 'light', density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true, // stored { theme: 'dark' } loads as { theme: 'dark', density: 'normal' }
})
```

It applies only when both sides are plain objects, and runs last, after `migrate` and the schema. Without a schema, that is often all a new field needs, with no version bump. With one, mind the order: a schema that requires the new field rejects the old object before the merge runs. Make the field optional in the schema (`.optional()` in Zod), or bump the `version` and add it in `migrate`.

## What onError receives

A rejected value reaches `onError` with an `Error` whose message names the key:

- a schema failure: `schema validation failed for key "user": <the schema's issues>`;
- a value from a newer release: `stored version 3 of key "user" is newer than version 2`.

These messages read the same in every package of the family since 0.5.0. If you matched on the wording of `smart-state` 0.4, see [Migrating](/migrate#error-messages).
