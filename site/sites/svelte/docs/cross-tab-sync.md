---
title: Cross-tab sync
description: Keep a smartState the same in every tab, over the storage event or a BroadcastChannel.
group: Guides
order: 70
---

`syncTabs` keeps a persisted state the same in every tab of the same origin. Change it in one tab, and every other tab's templates update with the new value, whatever framework each tab runs.

```ts
const count = smartState(0, { persist: true, storageKey: 'count', syncTabs: true })
```

The second demo on [the home page](/) is exactly this: open it in two tabs and press the buttons in either.

## Two transports

| `syncTabs` | Transport | Covers |
| --- | --- | --- |
| `true` or `'storage'` | the browser's `storage` event (with a custom storage, `true` means `'broadcast'`) | `localStorage` only |
| `'broadcast'` | a `BroadcastChannel` named after the key | `localStorage`, `sessionStorage` and custom storage, cookies included |

The browser fires the `storage` event in the other tabs whenever one of them writes `localStorage`, so `true` needs nothing else. It does not fire for `sessionStorage` or for a custom backend; `'broadcast'` sends every write over a channel instead:

```ts
const filters = smartState(
  { query: '', sort: 'recent' },
  {
    persist: true,
    storageKey: 'filters',
    storageType: 'session',
    syncTabs: 'broadcast',
  },
)
```

Where `BroadcastChannel` does not exist, `'broadcast'` falls back to the `storage` event.

## sessionStorage across tabs

`sessionStorage` belongs to one tab. With `'broadcast'`, a value received from another tab is also written into this tab's `sessionStorage`, without being sent on again, so a reload of this tab shows it.

## While something reads it

A state follows other tabs while something reads it: a template, an effect, a `$theme`. That is the same moment it is alive at all (see [lifetime](/docs/runes#lifetime)). With nothing reading it there is nothing to update; the next read of `.current` reads storage afresh, so what another tab wrote in between is not missed.

The channel opens when the first reader arrives and closes when the last one goes. Ten components on one key share one channel.

## With debounced writes

With [`writeDebounce`](/docs/debounce-and-flush), other tabs learn of a change when it is written, once the typing pauses, not on every keystroke. And a pending write never lands on top of a newer value: when another tab replaces or clears the entry in the meantime, the write waiting in this tab is dropped.

## Clearing from another tab

An entry removed from outside, by `clear()` in another tab, `localStorage.removeItem` or even `localStorage.clear()`, brings this tab back to the initial value.

## Channel names

The channel is `vss:<storageKey>` for `localStorage`, `vss:session:<storageKey>` for `sessionStorage`, and `vss:<name>:<storageKey>` for a storage with a `name`, such as `vss:cookie:<storageKey>` for cookies. States on the same key in different storages stay apart. Every package of the family uses these names: a Svelte tab and a React tab on one origin follow each other.
