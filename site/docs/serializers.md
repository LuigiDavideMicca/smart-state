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

`partialize` chooses what is written. What is read back is merged over the initial value:

```ts check
import { createSmartState } from '@smart-state/core'

export const form = createSmartState(
  { email: '', password: '' },
  { persist: true, storageKey: 'signup', partialize: ({ email }) => ({ email }) }
)
```

## Writing your own

A serializer is two functions, `write(value): string` and `read(raw): value`. Either may be async (compression, [encryption](/docs/encryption)).
