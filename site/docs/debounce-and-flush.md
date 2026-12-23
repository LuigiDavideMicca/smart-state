---
title: Debounce and flush
description: Write storage once the typing pauses, and never lose the last keystroke.
group: Features
order: 80
---

A text field bound to a persisted state writes storage on every keystroke. `writeDebounce` waits until the typing pauses, and writes once.

```ts
{
  persist: true,
  storageKey: 'draft',
  writeDebounce: 300,
}
```

Only the *write* is debounced. The state itself updates on every keystroke, so the input stays responsive, and everything sharing the key in the tab sees each change at once.

## Nothing is lost

A pending write is flushed, so the last value reaches storage:

- on `pagehide`, when the page is closed or navigated away from;
- when the tab is hidden (`visibilitychange`), often the last event a mobile browser fires before discarding a background tab;
- when the last user of the key goes: the last component unmounts (React, Solid, Svelte), the effect scope stops (Vue), the last listener unsubscribes (vanilla);
- on demand, with `flush()`.

## `flush()`

Every package hands you `flush()` with `reset()` and `clear()`: it writes a pending value right now and does nothing when there is none. Call it before anything that reads storage, such as a navigation or a submit:

```tsx fw=react
const [draft, setDraft, { flush }] = useSmartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

const send = () => {
  flush() // storage now holds the last keystroke
  submit()
}
```

```ts fw=vue
const [draft, setDraft, { flush }] = useState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

const send = () => {
  flush() // storage now holds the last keystroke
  submit()
}
```

```tsx fw=solid
const [draft, setDraft, { flush }] = createSmartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

const send = () => {
  flush() // storage now holds the last keystroke
  submit()
}
```

```ts fw=svelte
const draft = smartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

const send = () => {
  draft.flush() // storage now holds the last keystroke
  submit()
}
```

```ts fw=vanilla
const draft = createSmartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

const send = () => {
  draft.flush() // storage now holds the last keystroke
  submit()
}
```

## Debouncing needs a reader

A vanilla `createSmartState` is kept in memory until its `destroy()`, so debouncing works whether or not anything subscribes. A Svelte `smartState` is kept while something reads it (a template, an effect, a `subscribe`); with nothing reading it, there is nothing to wait for, and each write goes straight to storage. In a component that shows the value, that never happens.

## With other tabs

The write is what other tabs hear, over the `storage` event or a broadcast channel, so they receive the value once the typing pauses. And a pending write never overwrites a newer value: when another tab clears or replaces the entry in the meantime, the write waiting here is dropped.

## By key

`setSmartState`, `resetSmartState` and `clearSmartState` on a key nothing uses any more write storage at once, even with `writeDebounce`: there is nothing left to wait for. See [By key, from anywhere](/docs/outside-react).
