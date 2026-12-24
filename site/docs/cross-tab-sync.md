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
| `true` | The `storage` event; a `BroadcastChannel` for a custom storage | `localStorage` and custom storage. Zero setup. |
| `'storage'` | The browser's `storage` event | `localStorage` only. |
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

The channel is `vss:<key>` for `localStorage`, `vss:session:<key>` for `sessionStorage` and `vss:<name>:<key>` for a storage with a `name`, such as `cookieStorage()` or `indexedDBStorage()`. States on one key in different storages stay apart. A custom storage with no name uses `vss:<key>`. With a [prefix](/docs/app-settings), the key carries it. Every package uses these names, so a React tab, a Vue tab and a Svelte tab on one origin follow each other.

## `sessionStorage` across tabs

`sessionStorage` is per tab. A value received over the channel is also written to the receiving tab's `sessionStorage` — without being broadcast again — so a reload of that tab shows it.

## Coming and going

The channel opens when the first user of the key arrives, and closes cleanly when the last one leaves; one channel per key and tab, however many components use it. When the key is used again, storage is read afresh, so messages missed in between are not lost.

A pending [debounced write](/docs/debounce-and-flush) never lands on top of a newer value: when another tab clears or replaces the entry, the write waiting in this tab is dropped.

## With debounced writes

With [`writeDebounce`](/docs/debounce-and-flush), other tabs are told when the write lands, once the typing pauses, whatever the package and the transport.

## Two tabs at the same moment

When two tabs write one key at the same time, both read storage again and end on the value it holds.

## A value that does not pass

A value from another tab goes through `schema` or `parse` like a stored one. If it fails, `onError` gets the error with `'sync'`, and this tab keeps the value it has.

## Clearing from another tab

An entry removed from outside — `clear()` in another tab, `localStorage.removeItem`, even `localStorage.clear()` — brings this tab back to the initial value.
