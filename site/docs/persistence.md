Persistence is opt-in, per state: `persist: true` and a `storageKey`. The key names the entry in storage, and it is also the key the state is shared under.

```tsx
const [prefs, setPrefs] = useSmartState({ density: 'normal' }, {
  persist: true,
  storageKey: 'prefs'
})
```

## Which storage

| Option | Where the value goes |
| --- | --- |
| `storageType: 'local'` (default) | `localStorage`: survives a reload and a restart of the browser. |
| `storageType: 'session'` | `sessionStorage`: survives a reload, lives as long as the tab. |
| `storage: myBackend` | Anything with `getItem`, `setItem` and `removeItem`. Wins over `storageType`. |

A custom backend is a `StorageLike`:

```ts
interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}
```

Adapters are synchronous by design: async storage is out of scope. The package ships one adapter, [`cookieStorage()`](/docs/cookies-and-ssr), which the server can read too.

## Shared by key

Keyed state lives in a store shared by every component that uses the key, so two components that never talk to each other see the same value, and a write in one re-renders the other. There is no provider to mount.

```tsx
function ThemeToggle() {
  const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme' })
  return <button onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}>{theme}</button>
}

function Header() {
  const [theme] = useSmartState('light', { persist: true, storageKey: 'theme' })
  return <header className={theme}>…</header>
}
```

Stores are shared per key *and* per backend: `storageKey: 'theme'` in `localStorage`, in `sessionStorage` and in a custom `storage` are three separate stores. All custom backends share one store per key: an inline `cookieStorage()` is a new object on every render, so the store cannot key on the instance. `getSmartState`, `useSmartSelector` and the other keyed functions address the first store created for a key among those still in use.

Components sharing a store should pass the same options and initial value:

- the first initial value wins while the key is in use, and it is what `reset()` and `clear()` go back to;
- options from later components are merged in, and so are options that change on a re-render, such as a new `onError` closure or a toggled `syncTabs`;
- in development a `console.warn` flags the mismatch.

## Values JSON cannot hold

Values are written as JSON. A `Set`, a `Map`, a `Date`, `NaN` or a `BigInt` needs a serializer:

```tsx
useSmartState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (v) => JSON.stringify([...v])
  }
})
```

## Setting `undefined`

`undefined` cannot be represented in JSON, so setting a persisted state to `undefined` removes the stored entry: the current tab sees `undefined`, while a reload or another tab sees the initial value. The same goes for an entry removed from outside, including `localStorage.clear()` in another tab.

## When something fails

Storage can be full or unreachable, or it can hold garbage. A read, write or sync that fails does not throw into your render: it reaches `onError(error, context)`, with `context` one of `'read'`, `'write'` or `'sync'`. A value that cannot be read falls back to the initial value; if storage cannot be reached at all, the state keeps working in memory. Without `onError` the failure is logged with `console.warn`.

```tsx
useSmartState([], {
  persist: true,
  storageKey: 'cart',
  onError: (error, context) => report(error, { context })
})
```

## Memory

A key's store lives only while something uses it: a mounted component, a `useSmartSelector` or a `subscribeSmartState` listener. When the last one goes, a pending debounced write is flushed and the store is freed, so apps with ever-changing keys (`draft-${id}`) don't grow. What happens after that is in [Outside React](/docs/outside-react#memory).

## The storage format

With neither `ttl` nor `version`, the value is stored as its serialized self: `"dark"`, `{"density":"normal"}`. With either, it is wrapped in an envelope:

```json
{"__vss":1,"value":"\"dark\"","expires":1765200000000,"v":2}
```

`value` is the serialized value, `expires` a timestamp in milliseconds, `v` the version. The format is the same one [`vue-smart-state` and `nuxt-smart-state`](/#family) write, locked by byte-level fixture tests: a React island and a Vue app on the same origin read each other's persisted state.
