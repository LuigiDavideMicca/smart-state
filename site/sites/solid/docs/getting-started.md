---
title: Getting started
description: Install @smart-state/solid, write a first createSmartState, and make a Solid signal remember across reloads, components and tabs.
group: Start
order: 10
---

`@smart-state/solid` gives you `createSmartState`: a signal shaped like `createSignal` that can also remember. Persist it and it survives a reload, every component on its key reads one value, other tabs follow it, and it can expire, migrate and validate what it reads. No provider, no context, no store to wire. For a value that only needs to persist, there is a [lite entry](https://smart-state.luigimicca.com/docs/lite) on an engine about a third smaller.

## Install

```bash
npm install @smart-state/solid
# or: pnpm add / bun add / yarn add
```

It needs `solid-js` 1.8 or later, Solid 2 included. It brings `@smart-state/core`, the engine every package of the family shares, as its one dependency. The package is ESM only, like Solid, with its types included.

## A first state

With no options, `createSmartState` is a local signal and nothing more:

```tsx title=src/Counter.tsx
import { createSmartState } from '@smart-state/solid'

export function Counter() {
  const [count, setCount] = createSmartState(0)
  return <button onClick={() => setCount((n) => n + 1)}>{count()}</button>
}
```

`count` is an `Accessor<number>`: call it in JSX, in `createEffect`, in `createMemo`, and they follow it. `setCount` takes a value or an updater, as with `createSignal`.

## Make it remember

Add `persist: true` and a `storageKey`, and the value is written to `localStorage` on every change and read back on the next load:

```tsx title=src/Theme.tsx
import { createSmartState } from '@smart-state/solid'

type Theme = 'light' | 'dark'

export function Theme() {
  const [theme, setTheme] = createSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })
  return (
    <button onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>
      {theme()}
    </button>
  )
}
```

That one call restores the value, writes it on change, and with `syncTabs` keeps every open tab on the same theme.

## What you get back

`createSmartState(initial, options)` returns a tuple of three:

| | What it is |
| --- | --- |
| `value` | An `Accessor<T>`. Reading it tracks, like any signal. |
| `setValue(next)` | A value, or an updater `(current) => next`. |
| `controls` | `reset`, `clear`, `flush` and a few more: see [Controls](/docs/api#controls). |

The controls:

- `reset()` goes back to the initial value, and persists it.
- `clear()` removes the stored entry and goes back to the initial value.
- `flush()` writes a pending [debounced](/docs/debounce-and-flush) value now; without one, it does nothing.

```tsx
const [filters, setFilters, { reset }] = createSmartState({ q: '', sort: 'new' }, {
  persist: true,
  storageKey: 'filters',
})
```

## One key, one value

Every `createSmartState` with the same `storageKey` reads and writes one store. Two components that never pass a prop to each other stay in step, in the same tick:

```tsx title=src/Header.tsx
import { createSmartState } from '@smart-state/solid'

export function Header() {
  const [theme] = createSmartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme' })
  return <header class={theme()}>…</header>
}
```

Press the button in `Theme`, and `Header` changes class. The same holds for a React, Vue, Svelte or plain TypeScript widget on the same page: they all run on one engine. See [One memory, every framework](https://smart-state.luigimicca.com/docs/one-memory) on the family site.

## Where to go next

- [Signals, owners and cleanup](/docs/signals-and-owners): how it fits Solid's reactivity, and when a key is let go.
- [Persistence and storage](/docs/persistence): `localStorage`, `sessionStorage`, custom backends, serializers.
- [TTL and expiry](/docs/ttl): values that let go on their own.
- [Validation and migrations](/docs/validation-and-migrations): storage is untrusted input.
- [SolidStart, SSR and cookies](/docs/solidstart): server rendering, hydration, and the stored value from the first byte.
- [Examples](/examples): complete files to copy.
