---
title: Debounce and flush
description: Write storage once the typing pauses, keep inputs controlled, and never lose the last keystroke.
group: Guides
order: 80
---

A controlled `<input>` bound to a persisted state writes storage on every keystroke: `JSON.stringify` and `setItem` on the main thread, a `storage` event or a channel message in every other tab. `writeDebounce` waits until the typing pauses, and writes once.

```tsx
const [draft, setDraft] = useSmartState('', {
  persist: true,
  storageKey: 'draft',
  writeDebounce: 400,
})

return <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />
```

Only the *write* is debounced. The state itself updates on every keystroke, exactly as with `useState`, so the input stays controlled and responsive, and every component sharing the key sees each change at once.

## Nothing is lost

A pending write is flushed, so the last keystroke reaches storage:

- on `pagehide`, when the page is closed or navigated away from;
- when the tab is hidden (`visibilitychange`), often the last event a mobile browser fires before discarding a background tab;
- when the last component using the key unmounts, a route change included;
- on demand, with `flush()`.

## `flush()`

The third element of the tuple has `flush()`, which writes a pending value now and does nothing when there is none. Call it before anything that reads storage, such as a submit or a full-page navigation:

```tsx
const [draft, setDraft, { flush, clear }] = useSmartState('', {
  persist: true,
  storageKey: 'draft',
  writeDebounce: 400,
})

const send = async () => {
  flush() // storage holds the last keystroke, whatever happens next
  await submit(draft)
  clear() // sent: the draft can go
}
```

## Throttle instead

`throttle` is exported by the package. `writeDebounce: throttle(500)` writes at once and then at most every 500 ms, for changes that come without a pause, such as a drag. `writeDebounce: 0` makes one write per tick.

## With other tabs

Other tabs hear the write, over the `storage` event or a channel, so they get the value once the typing pauses. A pending write never overwrites a newer value: when another tab clears or replaces the entry in the meantime, the write waiting here is dropped. See [Cross-tab sync](/docs/cross-tab-sync#with-debounced-writes).

## With a TTL

With a [`ttl`](/docs/ttl), the deadline counts from the update, not from the moment the debounced write lands in storage.

## Outside React

`setSmartState`, `resetSmartState` and `clearSmartState` on a key no component uses any more write storage at once, even with `writeDebounce`: there is no component left to wait for. See [Outside React](/docs/outside-react#memory).
