---
title: Debounce and flush
description: Update the signal on every keystroke, write storage once the typing pauses, and never lose the last value.
group: Guides
order: 80
---

An input bound to a persisted state writes storage on every keystroke. `writeDebounce` waits until the typing pauses, then writes once.

```tsx
const [note, setNote] = createSmartState('', {
  persist: true,
  storageKey: 'note',
  writeDebounce: 400,
})

<textarea value={note()} onInput={(e) => setNote(e.currentTarget.value)} />
```

## Only the write waits

The signal itself updates on every set. The textarea stays live, and every component reading the key in this tab sees each keystroke as it happens. Storage, and the other tabs that listen to it, get the value once `writeDebounce` milliseconds pass without a new set.

## Throttle instead

`throttle` is exported by the package. `writeDebounce: throttle(500)` writes at once and then at most every 500 ms, for changes that come without a pause, such as a drag. `writeDebounce: 0` makes one write per tick.

## Nothing is lost

A pending write is flushed at once:

- on `pagehide`, when the page is closed or left;
- when the tab is hidden (`visibilitychange`), often the last event a mobile browser sends before it discards a tab in the background;
- when the last owner using the key is disposed: the component unmounts, the route changes, the `createRoot` is disposed;
- when you call `flush()`.

## flush()

`flush()` comes with `reset()` and `clear()` as the third element. It writes the pending value now, and does nothing when there is none. Call it before anything that reads storage rather than the signal: a full-page navigation to a page that reads the key, an iframe or a script that reads `localStorage` directly.

```tsx
const [draft, setDraft, { flush, clear }] = createSmartState('', {
  persist: true,
  storageKey: 'reply',
  writeDebounce: 400,
})

const send = async () => {
  flush() // storage holds the last keystroke, should the request fail and the page reload
  await post(draft())
  clear()
}
```

## Always a reader

A state from `@smart-state/solid` subscribes to its key from the moment it is created, in the browser, until its owner is disposed. So the debounce always has someone to wait for, and there is nothing to arrange.

## With other tabs

The write is what other tabs hear, over the `storage` event or the broadcast channel, so they get the value when the typing pauses. A pending write never overwrites a newer value: if another tab replaces or removes the entry while this one waits, the pending write is dropped.

## By key

`setSmartState`, `resetSmartState` and `clearSmartState` on a key that no component uses any more write storage at once, even with `writeDebounce`: there is nothing left to wait for. See [By key, outside components](/docs/by-key).

A form that keeps its draft this way is in [the examples](/examples#a-form-draft).
