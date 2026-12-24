---
title: A key that changes
description: "A storageKey that is a ref, a computed or a getter: state per user, per document or per route, following the key without a remount."
group: Guides
order: 30
---

A `storageKey` does not have to be a fixed string. It also takes a ref, a computed or a getter, and the state follows it: a draft per document, settings per user, filters per route.

```vue title=DraftEditor.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const props = defineProps<{ docId: string }>()

const [draft] = useState('', {
  persist: true,
  storageKey: () => `draft:${props.docId}`,
  writeDebounce: 300
})
</script>

<template>
  <textarea v-model="draft" />
</template>
```

Open another document and the same component shows that document's draft. No `:key` on the component, no remount, no watcher of your own.

## What happens when the key changes

In this order:

1. A pending [debounced](/docs/debounce-and-flush) write is flushed to the **old** key, so nothing typed is lost or filed under the wrong document.
2. The state lets go of the old key: its same-tab instances, its `syncTabs` listener or channel, and its TTL timer.
3. It reads the new key, or starts from the initial value when nothing is stored there. Starting from the initial value writes nothing.
4. From then on it persists and syncs under the new key only.

The key is watched synchronously, so a value set just before the key changes still belongs to the old key:

```ts
const key = ref('k1')
const [state] = useState(0, { persist: true, storageKey: key })

state.value = 5  // stored under k1
key.value = 'k2' // reads k2: 0 when nothing is stored there
```

## An empty key waits

An empty key pauses persistence until a key is set again. That suits a key built from something still loading:

```ts
const user = ref<{ id: string } | null>(null)

const [settings] = useState({ compact: false }, {
  persist: true,
  storageKey: () => (user.value ? `settings:${user.value.id}` : '')
})
```

While `user` is `null` the state is an ordinary ref holding the initial value. Once the user is known, it reads their settings.

## A key from the route

With Vue Router, a getter over the route gives every page its own state, kept when you come back to it:

```ts
import { useRoute } from 'vue-router'

const route = useRoute()

const [filters] = useState({ q: '', sort: 'recent' }, {
  persist: true,
  storageKey: () => `filters:${route.path}`,
  storageType: 'session',
  deepWatch: true
})
```

## While hydrating

In a component that [hydrates server HTML](/docs/cookies-and-ssr#hydration), or with `hydrate: 'mounted'`, a key that changes before the component has mounted is read at mount, like the first one would have been.

## The types

`useState` takes `UseStateReactiveOptions<T>`, whose `storageKey` is a `StorageKeySource`:

```ts
type StorageKeySource = string | Ref<string> | ComputedRef<string> | (() => string)
```

Options typed as `UseStateOptions<T>`, with a plain string key, are accepted as before.
