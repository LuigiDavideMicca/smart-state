---
title: Serializers and partialize
description: Dates, Maps, Sets and BigInts with richJson, and persisting only part of a value.
group: Features
order: 120
---

The default serializer is JSON, which has no `Date`, `Map`, `Set`, `BigInt`, `undefined`, `NaN` or `Infinity`. `richJson`, from `@smart-state/core/serializers`, keeps them:

```ts check
import { createSmartState } from '@smart-state/core'
import { richJson } from '@smart-state/core/serializers'

export const visits = createSmartState(
  { last: new Date(0), pages: new Set<string>() },
  { persist: true, storageKey: 'visits', serializer: richJson }
)
visits.set({ last: new Date(), pages: new Set(['/docs']) })
```

These types are stored as tagged objects, such as `{"$t":"Date","v":"2026-12-15T10:00:00.000Z"}`. A value with none of them is written as plain JSON, byte for byte, so switching an existing key to `richJson` reads what was already stored.

## Persisting part of a value

`partialize` chooses what is written. `omit()` and `pick()` build it from the names of the fields, nested ones included:

```ts check
import { createSmartState, omit } from '@smart-state/core'

export const account = createSmartState(
  { user: { name: '', token: '' }, theme: 'light' },
  { persist: true, storageKey: 'account', partialize: omit('user.token') }
)
```

`pick('theme', 'user.name')` is the opposite: only these. The paths are typed, up to four levels deep. What was left out comes back from the initial value. Any other nested object is read back as it was stored, so an entry you deleted from it stays deleted.

It also takes a function of your own. What is read back is then merged over the initial value one level deep:

```ts check
import { createSmartState } from '@smart-state/core'

export const form = createSmartState(
  { email: '', password: '' },
  { persist: true, storageKey: 'signup', partialize: ({ email }) => ({ email }) }
)
```

Pass `mergeDefaults: mergeDeep` if your function leaves out nested fields. Arrays and class instances are always replaced whole.

What is left out is not stored, either in the browser or, from 1.1, by a server that writes with Nuxt's `useCookieStorage()`. In 1.0 the server ignored `partialize`: see [moving to 1.1](/docs/migrate-1.1#security-partialize-in-nuxt).

## Compression

`compressed()`, from `@smart-state/core/compress`, gzips long values with the browser's own `CompressionStream`:

```ts check
import { createSmartState } from '@smart-state/core'
import { compressed } from '@smart-state/core/compress'

export const doc = createSmartState('', {
  persist: true,
  storageKey: 'doc',
  serializer: compressed({ threshold: 2048 })
})
```

- A value whose string is shorter than `threshold` (1024 by default) is stored as it is. A longer one is stored as `gz1:` followed by base64.
- What was stored before you added it is still read. Where `CompressionStream` is missing, values are written uncompressed.
- Compression is async, so the state [hydrates like an async storage](/docs/hydration): the stored value arrives after the first render.
- `compressed({ serializer: richJson })` compresses what another serializer wrote.

## Writing your own

A serializer is two functions, `write(value): string` and `read(raw): value`. Either may be async ([encryption](/docs/encryption)).
