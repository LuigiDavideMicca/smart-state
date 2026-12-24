---
title: Validation and migrations
description: "Standard Schema validation, versioned migrations, and values left by a newer release: treat what storage gives back as untrusted input."
group: Guides
order: 50
---

Storage is user-editable, and it outlives your releases: anyone can open the devtools and type into it, and a value written by last year's build is still there today. Treat what comes back as untrusted input.

## Schema validation

Pass any [Standard Schema](https://standardschema.dev) v1 schema (Zod 4, Valibot, ArkType and others) as `schema`. Data that fails it falls back to the initial value, exactly as corrupt data would.

```ts
import { z } from 'zod'
import { useState } from '@smart-state/vue'

const Prefs = z.object({ theme: z.enum(['light', 'dark']), fontSize: z.number() })
type Prefs = z.infer<typeof Prefs>

const [prefs, setPrefs] = useState<Prefs>({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  schema: Prefs
})
```

The Standard Schema interface is built into the package, so no schema library is a dependency. The state's type comes from the type parameter, or from the initial value, and the schema has to produce that type: a mismatch is a compile error. Annotate the state as above when the initial value is wider than the schema; a bare `'light'` literal is a `string`, and would let `setPrefs({ theme: 'nope', fontSize: 14 })` compile.

The schema runs when the state is read from storage, and on every value arriving from another tab. A schema may be async, and `migrate` too: the state shows its initial value until the stored one has been checked, as with an [async storage](https://smart-state.luigimicca.com/docs/async-storage).

### Or a plain function

No schema library? `parse` takes the stored value and returns it, or throws:

```ts
const [count] = useState(0, {
  persist: true,
  storageKey: 'count',
  parse: (value) => {
    if (typeof value !== 'number') throw new Error('expected a number')
    return value
  }
})
```

When both are given, `schema` wins and `parse` is ignored.

### What you hear about it

Rejected data is reported to `onError` either way: a throwing `parse` with its own error, a schema with an `Error` that lists its issues (`schema validation failed for key "prefs": …`). The context is `'read'` when the value came from storage and `'sync'` when it came from another tab. A stored value that is rejected leaves the initial value; one from another tab leaves the state as it is. For several versions, `migrations({ 2: (old) => …, 3: (old) => … })` builds a `migrate` that runs one step per version, in order.

```ts
onError: (error, context) => {
  if (context !== 'write') log.warn('stored prefs rejected', error)
}
```

## Versioned migrations

Shipped a new shape for a persisted value? Bump `version`, and migrate old data instead of breaking on it:

```ts
const [settings, setSettings] = useState({ theme: 'light', locale: 'en' }, {
  persist: true,
  storageKey: 'settings',
  version: 2,
  migrate: (value, fromVersion) => {
    if (fromVersion === 0) return { theme: value as string, locale: 'en' } // stored before versions
    if (fromVersion === 1) return { ...(value as { theme: string }), locale: 'en' }
    return undefined // unknown: discard it and start fresh
  }
})
```

- Values persisted before you set a `version` reach `migrate` as version `0`.
- Without a `migrate` function, outdated values are discarded.
- `migrate` returning `undefined` discards the value too: the state starts from the initial value.
- Migration runs **before** validation, so the schema only ever sees the current shape.
- A migrated value is written back once, in the browser, with the current version and its original expiry. The next load reads it directly instead of migrating it again.

## A value from a newer release

Roll a release back, and storage may hold values written by the newer one. Such a value is never handed to `migrate`, which only knows older shapes:

- the state starts from the initial value;
- the error is reported to `onError` (`stored version 3 of key "settings" is newer than version 2`);
- the stored data stays untouched until the user sets a new value, so it is still there when the newer release comes back.

`readSmartCookie` returns `undefined` for it, so the server renders the initial value too.
