---
title: Cross-tab sync
description: Keep a Vue ref the same in every tab, over the storage event or a BroadcastChannel, with every arriving value validated.
group: Guides
order: 70
---

`syncTabs` keeps a persisted state the same in every open tab of your site. Change the ref in one, and it changes in the others, templates and watchers included.

```ts
interface Item { id: number; qty: number }

const [cart, setCart] = useState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: true
})
```

Annotate empty arrays and objects, as in `useState<Item[]>([])`: TypeScript infers `never[]` from a bare `[]`.

## Over the storage event

`syncTabs: true`, or its explicit alias `'storage'`, listens to the browser's `storage` event. A change in one tab appears in every other. If another tab removes the key, or clears its storage, the state falls back to the initial value and stays removed: it is not written back.

Browsers fire `storage` events for `localStorage` writes only. For `sessionStorage`, or a custom backend such as cookies, use a `BroadcastChannel`.

A tab registers one `storage` listener for all its states, however many there are, and notifies only the instances of the key that changed.

## Over a BroadcastChannel

`syncTabs: 'broadcast'` syncs through a `BroadcastChannel` named `vss:<storageKey>` instead. It works with any storage backend, cookies included, and delivers the exact payload that was written.

```ts
const [n, setN] = useState(0, {
  persist: true,
  storageKey: 'counter',
  syncTabs: 'broadcast'
})
```

- On `sessionStorage` the channel is `vss:session:<storageKey>`, so it never mixes with the same key on `localStorage`. A value received from another tab is stored in this tab's `sessionStorage` too, so a reload keeps it.
- A storage with a `name` has a channel of its own, `vss:<name>:<storageKey>`: cookies use `vss:cookie:<storageKey>`.
- Every instance of a key in a tab shares one channel, closed when the last component using it unmounts.
- Where `BroadcastChannel` does not exist, it falls back to `storage` events.

The counter on the [home page](/) runs on exactly this: open the page in a second tab and press +1 in either.

## What arrives is checked too

A value from another tab goes through the same steps as one read from storage: the envelope's expiry, `migrate`, then `schema` or `parse`. A rejected value is reported to `onError` with the context `'sync'`, and the state keeps the value it has. An accepted one is applied without being written back, so two tabs never bounce a value between them.

## Within one tab

Instances of a key in the same tab are always in sync, with or without `syncTabs`. See [one key, one state in a tab](/docs/persistence#one-key-one-state-in-a-tab).

## How long listeners live

A listener or channel registered inside a component, or inside an effect scope, is removed when it is unmounted or stopped. One registered at module level, for a state shared by the whole app, lives for the session, on purpose. See [outside components](/docs/outside-components).

## With debounced writes

With [`writeDebounce`](/docs/debounce-and-flush), same-tab instances see every change at once, before the write. Other tabs follow the write, over either transport.

## With other frameworks

The channel names and the stored bytes are the same in every package of the smart-state family. A tab running a React or Svelte page on the same origin follows your Vue tab over the same channel: see [one memory, every framework](https://smart-state.luigimicca.com/docs/one-memory).
