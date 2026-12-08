`syncTabs` keeps a persisted state the same in every open tab of your site.

```ts
interface Item { id: number; qty: number }

const [cart, setCart] = useState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: true
})
```

> Annotate empty arrays and objects, as in `useState<Item[]>([])`: TypeScript infers `never[]` from a bare `[]`.

## Over the storage event

`syncTabs: true`, or its explicit alias `'storage'`, listens to the browser's `storage` event. Changes in one tab appear in every other. If another tab removes the key, or clears its storage, the state falls back to the initial value and stays removed: it is not written back.

The browser fires `storage` events for `localStorage` writes only. For `sessionStorage`, or for a custom backend such as cookies, use a `BroadcastChannel`.

A tab holds one `storage` listener for all its states, whatever their number, and finds the instances of a changed key directly.

## Over a BroadcastChannel

`syncTabs: 'broadcast'` syncs through a `BroadcastChannel` named `vss:<storageKey>` instead. It works with any storage backend, cookies included, and delivers the exact payload that was written.

```ts
const [cart, setCart] = useState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: 'broadcast'
})
```

- On `sessionStorage` the channel is `vss:session:<storageKey>`, so it never mixes with the same key on `localStorage`. A value received from another tab is also stored in this tab's `sessionStorage`, so a reload keeps it.
- Every instance of a key in a tab shares one channel, closed when the last component using it unmounts.
- Where `BroadcastChannel` does not exist, it silently falls back to `storage` events.

You can watch it in the [two-tab demo](/#demo-sync) on the home page: open it in a second tab and press the buttons in either.

## What arrives is checked too

A value from another tab goes through the same steps as one read from storage: the envelope's expiry, `migrate`, then `schema` or `parse`. A rejected value is reported to `onError` with the context `'sync'`, and the state falls back to the initial value. An accepted one is applied without being written back, so two tabs never echo a value between them.

## Within one tab

Instances of a key in the same tab are always in sync, with or without `syncTabs`. See [one key, one state in a tab](/docs/persistence#one-key-one-state-in-a-tab).

## How long listeners live

A listener or channel registered inside a component is removed when the component unmounts. One registered at module level, for a global store, lives for the session, on purpose.

## With debounced writes

With [`writeDebounce`](/docs/debounce-and-flush), same-tab instances and `'broadcast'` sync see every change at once, before the write. Sync over `storage` events follows the debounced write, since the event is the write.
