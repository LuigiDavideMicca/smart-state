---
title: Cross-tab sync
description: Keep a state the same in every tab, over the storage event or a BroadcastChannel.
group: Features
order: 70
---

`syncTabs` keeps a persisted state the same in every tab of the same origin. Change it in one, and the others update with the new value, whatever framework each tab runs.

```ts
{ persist: true, storageKey: 'count', syncTabs: true }
```

The [second demo on the home page](/#demos) is this: open it in two tabs, pick a different framework in each, and press the buttons.

## Two transports

| `syncTabs` | Transport | Covers |
| --- | --- | --- |
| `true` or `'storage'` | The browser's `storage` event | `localStorage` only. Zero setup. |
| `'broadcast'` | A `BroadcastChannel` named after the key | `localStorage`, `sessionStorage` and custom storage. |

The `storage` event is fired by the browser in the *other* tabs when one writes `localStorage`, so it needs nothing from you, but it isn't available for `sessionStorage` or a custom backend. `'broadcast'` sends every write over a channel instead:

```ts
{
  persist: true,
  storageKey: 'draft',
  storageType: 'session',
  syncTabs: 'broadcast',
}
```

Where `BroadcastChannel` doesn't exist, `'broadcast'` silently degrades to the `storage`-event path.

## Channel names

The channel is `vss:<key>` for `localStorage` and custom storage, and `vss:session:<key>` for `sessionStorage`, so a `localStorage` and a `sessionStorage` state on the same key stay apart. Every package uses these names, so a React tab, a Vue tab and a Svelte tab on one origin follow each other.

## `sessionStorage` across tabs

`sessionStorage` is per tab. A value received over the channel is also written to the receiving tab's `sessionStorage` — without being broadcast again — so a reload of that tab shows it.

## Coming and going

The channel opens when the first user of the key arrives, and closes cleanly when the last one leaves; one channel per key and tab, however many components use it. When the key is used again, storage is read afresh, so messages missed in between are not lost.

A pending [debounced write](/docs/debounce-and-flush) never lands on top of a newer value: when another tab clears or replaces the entry, the write waiting in this tab is dropped.

## With debounced writes

With [`writeDebounce`](/docs/debounce-and-flush), the React, Solid, Svelte and vanilla packages tell other tabs when the write lands, once the typing pauses. Vue and Nuxt tell them at once over a `BroadcastChannel`, and write storage when the typing pauses; over the `storage` event, they too follow the write.

## Clearing from another tab

An entry removed from outside — `clear()` in another tab, `localStorage.removeItem`, even `localStorage.clear()` — brings this tab back to the initial value.
