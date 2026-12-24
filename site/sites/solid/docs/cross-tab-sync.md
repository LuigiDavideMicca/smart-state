---
title: Cross-tab sync
description: Keep a Solid signal the same in every tab, over the storage event or a BroadcastChannel, sessionStorage included.
group: Guides
order: 70
---

`syncTabs` keeps a persisted state the same in every tab of the same origin. Set it in one tab, and in the others the accessor returns the new value and everything reading it updates.

```ts
const [count, setCount] = createSmartState(0, {
  persist: true,
  storageKey: 'count',
  syncTabs: true,
})
```

The [second demo on the home page](/) is this, with `'broadcast'`: open the page in two tabs and press the buttons in either.

## Two transports

| `syncTabs` | Transport | Works with |
| --- | --- | --- |
| `true` or `'storage'` | The browser's `storage` event (with a custom storage, `true` means `'broadcast'`) | `localStorage` |
| `'broadcast'` | A `BroadcastChannel` per key | `localStorage`, `sessionStorage` and custom storage |

The `storage` event is fired by the browser in the other tabs whenever one writes `localStorage`. It costs nothing to set up, but browsers don't fire it for `sessionStorage` or for a backend of your own. `'broadcast'` sends each write over a channel instead, and falls back to the `storage` event where `BroadcastChannel` doesn't exist.

```ts
const [step, setStep] = createSmartState(1, {
  persist: true,
  storageKey: 'checkout:step',
  storageType: 'session',
  syncTabs: 'broadcast',
})
```

## The channel

The channel of a key is named `vss:<key>`, `vss:session:<key>` for `sessionStorage`, or `vss:<name>:<key>` for a storage with a `name`, such as `vss:cookie:<key>` for cookies, so a `localStorage` and a `sessionStorage` state on the same key never hear each other. A tab opens one channel per key, however many components use it.

In Solid, the channel of a `'broadcast'` key opens with the first `createSmartState` on the key and closes when the last owner using it is disposed. When the key is used again, storage is read afresh, so a change made in another tab in the meantime is not missed.

`sessionStorage` belongs to one tab. A value received over the channel is also written to the receiving tab's own `sessionStorage`, without being sent on again, so a reload of that tab still shows it.

## With debounced writes

With [`writeDebounce`](/docs/debounce-and-flush), other tabs hear a value when it is written: once the typing pauses, not on every keystroke. Components in the same tab see every keystroke, since they share the store. A debounced write that is still waiting never lands on top of a newer value: when another tab replaces or removes the entry in the meantime, the waiting write is dropped.

## Removed in another tab

An entry removed from outside, by `clear()` in another tab, by `localStorage.removeItem`, even by `localStorage.clear()`, brings this tab back to the initial value.

## Across frameworks and bundles

Tabs don't need to run the same framework: every package of the family uses these channel names and the same stored format. Within one page a key is one store and needs no channel at all, even between parts bundled apart, such as micro-frontends, as long as each runs 1.1 or later.
