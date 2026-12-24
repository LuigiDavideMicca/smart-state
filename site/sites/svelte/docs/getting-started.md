---
title: Getting started
description: Install @smart-state/svelte, write a first smartState, and make it survive a reload.
group: Start
order: 10
---

`@smart-state/svelte` is state that remembers, for Svelte 5. You call `smartState(initial, options)` and get back an object with a reactive `.current`: read it in a template and it is tracked, assign it and every reader updates. Add a `storageKey` and the value survives a reload. Add options and it follows other tabs, expires, migrates and validates what it reads. No dependency beyond its own engine. For a value that only needs to persist, there is a [lite entry](https://smart-state.luigimicca.com/docs/lite) on an engine about a third smaller.

## Install

```bash
npm install @smart-state/svelte
```

pnpm, yarn and bun work the same. It needs Svelte 5.7 or later, for `createSubscriber` from `svelte/reactivity`. The package is plain ESM with types: no Vite plugin, no `svelte.config.js` entry, no preprocessing. It brings `@smart-state/core`, the engine every package of the family shares, with it.

## A first state

Without options, `smartState` is a local value, like a `$state` you read through `.current`:

```svelte title=Counter.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const count = smartState(0)
</script>

<button onclick={() => count.current++}>
  clicked {count.current} times
</button>
```

`count.current++` reads, adds one and assigns: the template updates. Nothing is stored yet.

## Make it remember

Add `persist: true` and a `storageKey`:

```svelte title=Theme.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState<'light' | 'dark'>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })
</script>

<button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>
  {theme.current}
</button>
<button onclick={theme.reset}>reset</button>
```

That call does four things:

- **reads** `localStorage['theme']` the first time `.current` is read, and falls back to `'light'` when there is nothing (or nothing valid) there;
- **writes** it on every change;
- **shares** it: every `smartState` with `storageKey: 'theme'` in the page is the same value, in this component, in another one, in a module;
- **follows other tabs**, because of `syncTabs: true`.

`persist: true` requires a `storageKey`, and the persistence options (`ttl`, `syncTabs`, `version`…) only exist next to `persist`. The types enforce both: see [TypeScript](/docs/typescript#impossible-options-dont-compile).

## What you get back

| Member | What it does |
| --- | --- |
| `.current` | The value. Tracked when read in a template, a `$derived` or an `$effect`; assign it to set it. |
| `set(next)` | Sets a value, or updates it from the current one: `count.set((n) => n + 1)`. |
| `update(fn)` | Updates from the current value, as in the store contract. |
| `subscribe(run)` | The store contract: `$theme` works. Returns the unsubscribe function. |
| `reset()` | Back to the initial value, persisted too. |
| `clear()` | Removes the stored entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/debounce-and-flush) value now. |
| `initial` | The initial value. |
| `hydrated()`, `persistent()`… | Whether the stored value has arrived, and whether what you set is being kept: see [the API reference](/docs/api#the-smartstate-object). |

The methods are bound: `onclick={theme.reset}` works as it is. [The API reference](/docs/api) has every detail.

## Where it works

- **In a component**, as above: the state belongs to the component, and the key's value is shared with everything else using it.
- **In a module**, `.svelte.ts` or plain `.ts`: export it once and import it anywhere. smartState has no rune in its source, so the file does not need the `.svelte` suffix unless it uses runes of its own. See [Persistence](/docs/persistence#in-a-module).
- **On the server**: it renders the initial value and never touches storage. See [SvelteKit and SSR](/docs/sveltekit).

## Where to go next

- [Runes and .current](/docs/runes): how tracking, assignment, `bind:` and lifetime work.
- [Persistence and storage](/docs/persistence): storage types, custom backends, serializers.
- [TTL](/docs/ttl) and [validation and migrations](/docs/validation-and-migrations): values that expire, and storage treated as untrusted input.
- [SvelteKit and SSR](/docs/sveltekit): render the stored value from the first byte.
- [Examples](/examples): complete apps to copy.

The same engine runs the React, Vue, Nuxt and Solid packages: the [family site](https://smart-state.luigimicca.com) shows them side by side.
