---
title: Cross-tab sync
description: Keep React state the same in every tab, over the storage event or a BroadcastChannel, sessionStorage and cookies included.
group: Guides
order: 70
---

`syncTabs` keeps a persisted state the same in every tab and window of the same origin. Change it in one, and the components using it in the others re-render with the new value. A user who logs out in one tab is logged out in all of them; a cart updated in one tab is right in the next.

```tsx
const [count, setCount] = useSmartState(0, { persist: true, storageKey: 'count', syncTabs: true })
```

## Two transports

| `syncTabs` | Transport | Covers |
| --- | --- | --- |
| `true` or `'storage'` | The browser's `storage` event | `localStorage` only. Nothing to set up. |
| `'broadcast'` | A `BroadcastChannel` named after the key | `localStorage`, `sessionStorage` and custom storage such as cookies. |

The browser fires the `storage` event in the *other* tabs whenever one writes `localStorage`, so it costs nothing, but it never fires for `sessionStorage`, cookies or a custom backend. `'broadcast'` sends every write over a channel instead:

```tsx
useSmartState('', {
  persist: true,
  storageKey: 'draft',
  storageType: 'session',
  syncTabs: 'broadcast',
})
```

Where `BroadcastChannel` doesn't exist, `'broadcast'` quietly falls back to the `storage` event.

`syncTabs` can change between renders: toggle it and the channel opens or closes.

## Channel names

The channel is `vss:<key>` for `localStorage`, `vss:session:<key>` for `sessionStorage` and `vss:<name>:<key>` for a storage with a `name`, such as `vss:cookie:<key>` for cookies. States on the same key in different storages never hear each other.

## `sessionStorage` across tabs

`sessionStorage` belongs to one tab. A value that arrives over the channel is also written to the receiving tab's `sessionStorage`, without being broadcast again, so reloading that tab shows it.

## Coming and going

The channel opens when the first component using the key mounts, and closes when the last one unmounts. When a component mounts again, storage is read afresh, so a change made in another tab while nothing here was listening is not missed. StrictMode's double mount opens one channel, not two.

## With debounced writes

Other tabs hear the *write*, so with [`writeDebounce`](/docs/debounce-and-flush) they receive the value once the typing pauses, not on every keystroke. A pending write never lands on top of a newer value: when another tab clears or replaces the entry in the meantime, the write waiting in this tab is dropped.

## Clearing from another tab

`clear()` in another tab, or `clearSmartState(key)` there, brings this tab back to the initial value with either transport. With `syncTabs: true`, so does an entry removed by any other code: `localStorage.removeItem`, even `localStorage.clear()`, since the browser reports those as `storage` events too. A channel only carries what smart-state sends.

## Across frameworks

The channel names and the stored bytes are the same in every package of the smart-state family, so a React tab and a Vue, Solid or Svelte tab on one origin follow each other. See [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).
