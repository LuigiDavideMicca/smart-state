---
title: Signals, owners and cleanup
description: "How createSmartState fits Solid: an accessor like createSignal, slices with createMemo, owners, onCleanup, createRoot and freed keys."
group: Start
order: 20
---

`createSmartState` is built to behave like the signal you already know. This page covers where it is the same as `createSignal`, the few places it differs, and how it follows Solid's owners: when it subscribes, when it lets go, and what that means for memory.

## Like createSignal

```tsx
const [count, setCount] = createSignal(0)
const [saved, setSaved] = createSmartState(0, { persist: true, storageKey: 'saved' })
```

Both give an accessor and a setter. Both accessors track wherever they are read: JSX, `createEffect`, `createMemo`, `createResource` sources. Both setters take a value or an updater. A component that uses one can switch to the other without touching its JSX.

The differences are small and deliberate:

- **A third element.** `createSmartState` returns `[value, setValue, controls]`, with `reset`, `clear` and `flush`.
- **The setter returns nothing.** `setValue` is typed `(next) => void`; read the accessor if you need the new value.
- **No `equals` option.** A set with the same value (`Object.is`) is ignored: nothing is written, nothing re-runs.
- **Writes are shared.** A set reaches every user of the key, in this tab and, with `syncTabs`, in the others.

## Replace, don't mutate

The value is held as a whole and compared by identity. Mutating an object in place and setting the same reference does nothing, exactly as with `createSignal`:

```tsx
// wrong: the same reference, so the set is ignored and nothing is written
setPrefs((p) => {
  p.name = 'Ada'
  return p
})

// right: a new object, stored and seen by every user of the key
setPrefs((p) => ({ ...p, name: 'Ada' }))
```

It is a signal, not a `createStore`: there is no path syntax and no per-property tracking. For fine-grained reads of one field, derive it.

## Reading a slice

Everything that reads `prefs()` re-runs when any field changes. A `createMemo` narrows it: the memo re-runs, but what depends on it only does when its own result changes.

```tsx
const [prefs, setPrefs] = createSmartState({ accent: 'azure', name: '' }, {
  persist: true,
  storageKey: 'prefs',
})

const accent = createMemo(() => prefs().accent)

// typing a name re-runs the memo, not this effect
createEffect(() => {
  document.documentElement.dataset.accent = accent()
})
```

## Owners and cleanup

In the browser, `createSmartState` subscribes to its key's store as soon as it is created. What ends that subscription is the owner it was created under:

- **In a component or a `createRoot`**, the subscription is removed with `onCleanup`: when the component unmounts, or the root is disposed.
- **Outside any owner** (top-level module code, say), it stays subscribed for the life of the page. That works, with no warning.

When the last subscriber of a key goes, a pending debounced write is flushed, the tab-sync channel is closed, and the key's store is freed from memory. The next `createSmartState` on that key reads storage afresh. Apps with ever-changing keys, such as `draft:${id}`, don't grow.

```tsx
function Draft(props: { id: string }) {
  // one store per document; freed when this component unmounts
  const [text, setText] = createSmartState('', {
    persist: true,
    storageKey: `draft:${props.id}`,
    writeDebounce: 300,
  })
  return <textarea value={text()} onInput={(e) => setText(e.currentTarget.value)} />
}
```

The key is read once, when the state is created. To follow a changing `id`, re-create the component when it changes: a keyed `<Show>`, or a route that mounts it per id.

### State outside components

A state that several parts of the app import is best made in a `createRoot`: you get a `dispose` to call when it is no longer needed, and memos made next to it have an owner, so Solid has nothing to warn about.

```ts title=src/cart.ts
import { createMemo, createRoot } from 'solid-js'
import { createSmartState } from '@smart-state/solid'

export const cart = createRoot(() => {
  const [items, setItems] = createSmartState<string[]>([], { persist: true, storageKey: 'cart' })
  const count = createMemo(() => items().length)
  return { items, setItems, count }
})
```

On a server, a module is evaluated once per process: see [Module-level state on the server](/docs/solidstart#module-level-state-on-the-server) before doing this in SolidStart.

## The first initial value wins

The store of a key is created by the first `createSmartState` that uses it. Its initial value is the one `reset()` and `clear()` go back to, and the one used when storage holds nothing valid. Later calls on the same key join that store: their options are merged in, and in development a `console.warn` says so when initial values or options differ. Keep one definition of a key in one place, a small function or module, and call it from every component.

## Lazy initial values

Like `createSignal`, the initial value can be a function. It runs once, when the key's store is created:

```ts
const [layout, setLayout] = createSmartState(() => defaultLayoutFor(window.innerWidth), {
  persist: true,
  storageKey: 'layout',
})
```

Since an initializer is called, a function cannot be stored as the value itself.

## Solid 1 and Solid 2

One build serves both. The APIs that moved between them (`onMount` became `onSettled`, and the hydration flag became `isHydrating()`) are looked up at runtime instead of imported by name, so the package never imports something your version doesn't have.

## Next to makePersisted

[`makePersisted`](https://github.com/solidjs-community/solid-primitives/tree/main/packages/storage) from `@solid-primitives/storage` wraps a signal or a store you already made, and accepts async storage. It is the right tool for an async backend or for persisting a `createStore`. `createSmartState` makes the signal itself, and adds what `makePersisted` leaves to you: TTL, versioned migrations, Standard Schema validation, debounced writes with a flush, state shared by key across components, and the storage format every framework of the [smart-state family](https://smart-state.luigimicca.com) reads.
