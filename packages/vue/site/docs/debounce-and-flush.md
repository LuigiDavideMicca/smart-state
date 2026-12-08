Persisting a text input? Writing storage on every keystroke is wasted work: `localStorage` is synchronous, and every write serializes the whole value. `writeDebounce` waits for the typing to pause.

```ts
const [draft, setDraft, { flush }] = useState('', {
  persist: true,
  storageKey: 'message-draft',
  writeDebounce: 300 // ms
})
```

The state itself changes at once, on every keystroke; only the write to storage waits until `writeDebounce` milliseconds have passed without a change.

## The last keystroke is never lost

A pending write is flushed:

- when the component unmounts, or the effect scope that made the state is stopped;
- when the page is hidden, for instance when you switch tabs, or switch apps on a phone;
- when the page is closed or navigated away from;
- when the storage key [changes](/docs/reactive-key), to the key being left;
- whenever you call `flush()`.

```vue
<script setup lang="ts">
import { useState } from 'vue-smart-state'

const [draft, , { flush }] = useState('', {
  persist: true,
  storageKey: 'message-draft',
  writeDebounce: 300
})

async function send() {
  flush() // storage holds the final text before anything else happens
  await post(draft.value)
}
</script>

<template>
  <textarea v-model="draft" />
  <button @click="send">Send</button>
</template>
```

`flush()` is a no-op when nothing is pending. `reset()` and `clear()` drop a pending write, since what they do replaces it.

## Who sees what, and when

- **Same-tab instances** of the key see every change at once, without waiting for the write. A new instance created while a write is pending flushes it first, so it reads the newest value, not the older one in storage.
- **`syncTabs: 'broadcast'`** posts every change at once too.
- **`syncTabs: true`** (the `storage` event) follows the write, since the event is the write.

Without a `ttl`, an edit undone before its write, such as a character typed and deleted again, writes nothing: storage already holds that value. (With a `ttl`, the write goes ahead, since it renews the expiry.)

The [debounce demo](/#demo-draft) on the home page counts both: the changes, and the writes they cost.
