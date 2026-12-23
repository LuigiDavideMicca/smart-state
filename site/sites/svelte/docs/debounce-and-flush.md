---
title: Debounce and flush
description: Bind an input to .current and write storage once the typing pauses, without losing the last keystroke.
group: Guides
order: 80
---

A textarea bound to a persisted `.current` writes storage on every keystroke. `writeDebounce` waits until the typing pauses for that many milliseconds, and writes once.

```svelte title=Draft.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const draft = smartState('', {
    persist: true,
    storageKey: 'draft',
    writeDebounce: 400,
  })
</script>

<textarea bind:value={draft.current} rows="8"></textarea>
```

## Only the write waits

The state itself changes on every keystroke: the textarea stays responsive, and everything reading the key in this tab (a word count, a preview, another component) sees each change at once. Only the write to storage, and what other tabs receive, waits for the pause.

## Nothing is lost

A pending write is flushed, so the last keystroke reaches storage:

- on `pagehide`, when the page is closed or navigated away from;
- when the tab is hidden (`visibilitychange`), often the last event a mobile browser sends before it discards a background tab;
- when the last reader of the key goes, such as the component that shows the draft being destroyed;
- on demand, with `flush()`.

## flush before a submit

`flush()` writes a pending value right now, and does nothing when there is none. Call it before anything that reads storage rather than the state, such as a full-page navigation, or code that reads `localStorage` itself:

```svelte title=Comment.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const draft = smartState('', { persist: true, storageKey: 'comment', writeDebounce: 400 })

  async function send(event: SubmitEvent) {
    event.preventDefault()
    draft.flush() // storage holds the last keystroke, whatever happens next
    const res = await fetch('/api/comments', { method: 'POST', body: JSON.stringify({ text: draft.current }) })
    if (res.ok) draft.clear() // sent: remove the draft
  }
</script>

<form onsubmit={send}>
  <textarea bind:value={draft.current}></textarea>
  <button>Send</button>
</form>
```

If the request fails, the draft is still in storage for the next attempt, even after a reload.

## Debouncing needs a reader

A `smartState` is kept in memory while something reads it. A component that shows or binds the value always does, so in components this never comes up. A state in a module that nothing reads at the moment has nothing to wait for: each assignment goes straight to storage. That is the safe direction, since nothing is ever left unwritten.

If you write a module state from code with no component involved and still want the writes debounced, keep a reader for as long as it matters: `const stop = draft.subscribe(() => {})`, and `stop()` when done.

## With other tabs

Other tabs follow the write, not the keystroke: they receive the value once the typing pauses. A pending write is dropped when another tab replaces or clears the entry first, so it never overwrites a newer value. See [cross-tab sync](/docs/cross-tab-sync#with-debounced-writes).

## By key

`setSmartState`, `resetSmartState` and `clearSmartState` on a key nothing reads any more write storage at once, even with `writeDebounce`: there is nothing left to wait for. See [by key](/docs/by-key).
