---
title: Runes and .current
description: How .current is tracked in templates, $derived and $effect, how to assign and bind it, and how long a state lives.
group: Start
order: 20
---

A `smartState` follows the same rules as the reactive classes Svelte ships (`MediaQuery`, and what `fromStore` returns): the value lives on `.current`, reading it where Svelte tracks dependencies subscribes, and assigning it sets it. Under the hood it is built on `createSubscriber` from `svelte/reactivity`, the primitive those classes use.

## Reading subscribes

Read `.current` in a template, a `$derived` or an `$effect`, and that place re-runs when the value changes, whoever changed it: this component, another component on the same key, a by-key call, another tab, or an expiring `ttl`.

```svelte title=Status.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme' })
  const dark = $derived(theme.current === 'dark')

  $effect(() => {
    document.documentElement.dataset.theme = theme.current
  })
</script>

<p>{dark ? 'Dark' : 'Light'} mode</p>
```

Reading it anywhere else, in an event handler or a plain function, returns the current value without subscribing to anything.

## Assigning sets

```ts
theme.current = 'dark'
count.current++
count.current += 10
```

An assignment persists the value (or schedules the write, with `writeDebounce`) and updates every reader. Assigning the value it already holds does nothing. A function assigned to `.current` is stored as a value; to update from the current value, use `set(fn)` or `update(fn)`:

```ts
count.set((n) => n + 1)
count.update((n) => n * 2)
```

## Replace objects, never mutate them

`.current` is the stored value itself, not a deep proxy like `$state`. Changing a field in place changes nothing anyone can see: no reader updates, and nothing is written.

```ts
prefs.current.name = 'Ada' // ✕ not tracked, not persisted

prefs.current = { ...prefs.current, name: 'Ada' } // ✓
prefs.set((p) => ({ ...p, name: 'Ada' })) // ✓ the same thing
```

Arrays too: `cart.current = [...cart.current, item]`, not `cart.current.push(item)`. Persisted values go through JSON anyway, so a new object per change is the natural shape for them.

## bind:value

A `.current` holding a string, a number or a boolean binds directly:

```svelte title=Draft.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const draft = smartState('', { persist: true, storageKey: 'draft', writeDebounce: 400 })
  const subscribed = smartState(false, { persist: true, storageKey: 'newsletter' })
</script>

<textarea bind:value={draft.current}></textarea>
<label><input type="checkbox" bind:checked={subscribed.current} /> Send me the newsletter</label>
```

Every keystroke assigns `.current`; with [`writeDebounce`](/docs/debounce-and-flush) storage is written once the typing pauses.

### Fields of an object

`bind:value={prefs.current.name}` would mutate the object in place, which is the case above that does nothing. Write the input out instead, as the demo on the home page does:

```svelte
<input
  value={prefs.current.name}
  oninput={(e) => (prefs.current = { ...prefs.current, name: e.currentTarget.value })}
/>
```

On Svelte 5.9 or later, a function binding says the same thing in one attribute:

```svelte
<input
  bind:value={
    () => prefs.current.name,
    (name) => (prefs.current = { ...prefs.current, name })
  }
/>
```

## In $derived and $effect

Anything computed from a smart state belongs in a `$derived`, not in a second smart state:

```ts
const total = $derived(cart.current.reduce((sum, item) => sum + item.price * item.qty, 0))
```

An `$effect` that reads `.current` re-runs on every change, which makes it the place to push the value into the DOM or a library: a `data-theme` on `<html>`, a chart's colours, an analytics call. Avoid an effect that writes back into the same state it reads.

## Lifetime

A state listens while something reads it: a template, a `$derived` that is itself read, an `$effect`, or a `subscribe` call (which is what `$theme` does). When the last reader goes (the component is destroyed, or the effect is torn down), the subscription ends: a pending debounced write is flushed, and if nothing else uses the key it is freed from memory, so keys like `draft:${id}` do not pile up.

Nothing is lost by that. The next read of `.current` reads storage afresh, so a state in a module that nothing renders for a while comes back with whatever another tab wrote in the meantime. What changes while nothing reads it:

- there is no tab sync and no expiry timer running, because there is no one to tell; the next read still sees the latest stored value, and an expired one reads as the initial value;
- `writeDebounce` has nothing to wait for, so each write goes straight to storage.

A state used in a template is always read, so none of this applies to components that show the value.
