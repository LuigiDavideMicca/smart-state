A text field bound to a persisted state writes storage on every keystroke. `writeDebounce` waits until the typing pauses, and writes once.

```tsx
const [draft, setDraft] = useSmartState('', {
  persist: true,
  storageKey: 'draft',
  writeDebounce: 300
})
```

Only the *write* is debounced. The state itself updates on every keystroke, as `useState` would, so the input stays responsive, and every component sharing the key sees each change at once.

## Nothing is lost

A pending write is flushed, so the last value reaches storage:

- on `pagehide`, when the page is closed or navigated away from;
- when the tab is hidden (`visibilitychange`), often the last event a mobile browser fires before discarding a background tab;
- when the last component using the key unmounts;
- on demand, with `flush()`.

## `flush()`

The third element of the tuple includes `flush()`, which writes a pending value right now and does nothing when there is none. Call it before anything that reads storage, such as a navigation or a submit:

```tsx
const [draft, setDraft, { flush }] = useSmartState('', {
  persist: true,
  storageKey: 'draft',
  writeDebounce: 300
})

const send = () => {
  flush() // storage now holds the last keystroke
  submit()
}
```

## With other tabs

The write is what other tabs hear, over the `storage` event or a broadcast channel, so they receive the value once the typing pauses. And a pending write never overwrites a newer value: when another tab clears or replaces the entry in the meantime, the write waiting here is dropped.

## Outside React

`setSmartState`, `resetSmartState` and `clearSmartState` on a key no component uses any more write storage at once, even with `writeDebounce`: there is no component left to wait for. See [Outside React](/docs/outside-react).
