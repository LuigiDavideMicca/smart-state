---
title: Debounce and flush
description: Write storage once the typing pauses, with v-model and deepWatch, and never lose the last keystroke.
group: Guides
order: 60
---

Persisting a text input? Writing storage on every keystroke is wasted work: `localStorage` is synchronous, and every write serializes the whole value. `writeDebounce` waits for the typing to pause.

```ts
const [draft, setDraft, { flush }] = useState('', {
  persist: true,
  storageKey: 'message-draft',
  writeDebounce: 300 // ms
})
```

The ref itself changes at once, on every keystroke, and so does everything that reads it. Only the write to storage waits until `writeDebounce` milliseconds have passed without a change.

## The last keystroke is never lost

A pending write is flushed:

- when the component unmounts, or the effect scope that made the state is stopped;
- when the page is hidden: switching tabs, or switching apps on a phone;
- when the page is closed or navigated away from;
- when the storage key [changes](/docs/reactive-key), to the key being left;
- whenever you call `flush()`.

```vue title=MessageBox.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [draft, , { flush, clear }] = useState('', {
  persist: true,
  storageKey: 'message-draft',
  writeDebounce: 300
})

async function send() {
  flush() // storage holds the final text before anything else happens
  await sendMessage(draft.value)
  clear() // sent: the draft goes
}
</script>

<template>
  <textarea v-model="draft" />
  <button @click="send">Send</button>
</template>
```

`flush()` does nothing when no write is pending. `reset()` and `clear()` drop a pending write, since what they do replaces it.

## With v-model on an object

`v-model="form.title"` edits the object in place. To persist that, add `deepWatch: true`, and the debounce applies to nested edits the same way:

```ts
const [form] = useState({ title: '', body: '' }, {
  persist: true,
  storageKey: 'post-draft',
  writeDebounce: 400,
  deepWatch: true
})
```

## Who sees what, and when

- **Same-tab instances** of the key see every change at once, without waiting for the write. A new instance created while a write is pending flushes it first, so it reads the newest value, not the older one in storage.
- **Other tabs** follow the write, whichever transport `syncTabs` uses.
- **A throttle instead**: `writeDebounce: throttle(500)`, with `throttle` from the package, writes at once and then at most every 500 ms. It suits changes that come without a pause, such as a drag. `writeDebounce: 0` makes one write per tick.
- **`syncTabs: true`** (the `storage` event) follows the write, since the event is the write.

Without a `ttl`, an edit undone before its write, such as a character typed and deleted again, writes nothing: storage already holds that value. With a `ttl` the write goes ahead, since it renews the expiry.
