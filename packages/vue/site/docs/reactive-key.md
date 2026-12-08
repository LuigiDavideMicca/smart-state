A `storageKey` does not have to be a fixed string. It also takes a ref, a computed or a getter, and the state follows it: state stored per user, per document, per route.

```vue
<script setup lang="ts">
import { useState } from 'vue-smart-state'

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

Open another document, and the same component shows that document's draft, with no `key` on the component and no remount.

## What happens when the key changes

In order:

1. A pending [debounced](/docs/debounce-and-flush) write is flushed to the **old** key first, so nothing typed is lost or misfiled.
2. The state lets go of the old key: its same-tab instances, its `syncTabs` listener or channel, and its TTL timer.
3. It reads the new key, or starts from the initial value when nothing is stored there. Starting from the initial value writes nothing.
4. From then on, it persists and syncs under the new key only.

The key is watched synchronously, so a value set just before the key changes still belongs to the old key:

```ts
const key = ref('k1')
const [state] = useState(0, { persist: true, storageKey: key })

state.value = 5 // stored under k1
key.value = 'k2' // reads k2; the state is 0 when nothing is stored there
```

An empty key pauses persistence until a key is set again. That is handy while what the key depends on is still loading:

```ts
const user = ref<{ id: string } | null>(null)

const [settings] = useState({ compact: false }, {
  persist: true,
  storageKey: () => (user.value ? `settings:${user.value.id}` : '')
})
```

With [`hydrate: 'mounted'`](/docs/cookies-and-ssr#hydration), a key that changes before the component has mounted is read at mount, like the first one.

## The types

`useState` takes `UseStateReactiveOptions<T>`, whose `storageKey` is a `StorageKeySource`:

```ts
type StorageKeySource = string | Ref<string> | ComputedRef<string> | (() => string)
```

Options typed as `UseStateOptions<T>`, with a plain string key, keep working as before.

Try it in the [reactive key demo](/#demo-key) on the home page: type in one document and switch to another at once.
