`syncTabs` keeps a persisted state the same in every tab of the same origin. Change it in one, and the others re-render with the new value.

```tsx
useSmartState(0, { persist: true, storageKey: 'count', syncTabs: true })
```

## Two transports

| `syncTabs` | Transport | Covers |
| --- | --- | --- |
| `true` or `'storage'` | The browser's `storage` event | `localStorage` only. Zero setup. |
| `'broadcast'` | A `BroadcastChannel` named after the key | `localStorage`, `sessionStorage` and custom storage. |

The `storage` event is fired by the browser in the *other* tabs when one writes `localStorage`, so it needs nothing from you, but it isn't available for `sessionStorage` or a custom backend. `'broadcast'` sends every write over a channel instead:

```tsx
useSmartState('', {
  persist: true,
  storageKey: 'draft',
  storageType: 'session',
  syncTabs: 'broadcast'
})
```

Where `BroadcastChannel` doesn't exist, `'broadcast'` silently degrades to the `storage`-event path.

## Channel names

The channel is `vss:<key>` for `localStorage` and custom storage, and `vss:session:<key>` for `sessionStorage`, so a `localStorage` and a `sessionStorage` state on the same key stay apart. The names match `vue-smart-state`, so React and Vue tabs on the same origin sync with each other.

## `sessionStorage` across tabs

`sessionStorage` is per tab. A value received over the channel is also written to the receiving tab's `sessionStorage` — without being broadcast again — so a reload of that tab shows it.

## Coming and going

The channel opens when the first component using the key mounts, and closes cleanly when the last subscriber unmounts. When a component mounts again, storage is read afresh, so messages missed in between are not lost.

A pending [debounced write](/docs/debounce-and-flush) never lands on top of a newer value: when another tab clears or replaces the entry, the write waiting in this tab is dropped.

## Clearing from another tab

An entry removed from outside — `clear()` in another tab, `localStorage.removeItem`, even `localStorage.clear()` — brings this tab back to the initial value.
