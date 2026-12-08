Persistence is two options: `persist: true` and a `storageKey`. The value is read from storage when the state is created, and written back on every change.

```ts
const [user, setUser] = useState({ name: 'Alice' }, {
  persist: true,
  storageKey: 'user',
  storageType: 'local' // 'local' (the default) or 'session'
})
```

## Where it is stored

`storageType` picks `localStorage` (the default) or `sessionStorage`. Where the browser refuses web storage altogether (Safari with cookies off, a sandboxed iframe), reading `window.localStorage` throws: the error goes to `onError` and the state lives in memory instead.

### Any synchronous backend

Anything with `getItem`, `setItem` and `removeItem`, all synchronous, works as a backend through the `storage` option. It takes precedence over `storageType`.

```ts
import { useState, type StorageLike } from 'vue-smart-state'

const memory = new Map<string, string>()
const inMemory: StorageLike = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: (key) => void memory.delete(key)
}

const [filters] = useState({ q: '' }, { persist: true, storageKey: 'filters', storage: inMemory })
```

The package ships one: [`cookieStorage()`](/docs/cookies-and-ssr), whose values travel with every request so the server can render them.

## What ends up in storage

With no `ttl` and no `version`, the stored string is the serializer's output, plain JSON by default: `useState({ n: 1 }, …)` stores `{"n":1}`. With either, the value is wrapped in an envelope that carries the expiry and the version:

```json
{ "__vss": 1, "value": "{\"n\":1}", "expires": 1765200000000, "v": 2 }
```

Both forms are read back, so plain values written before you added a `ttl` or a `version` keep working. The envelope is the same one the [React and Nuxt packages](/#family) write.

## Custom serializers

JSON cannot represent `Date`, `Map`, `Set` or `NaN`. For those, pass a `serializer`:

```ts
const [tags, setTags] = useState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (value) => JSON.stringify([...value])
  }
})
```

`write` must be deterministic: the same value always gives the same string. That is how a value arriving from another tab is recognised, and not written back.

## One key, one state in a tab

Every `useState` that persists under the same storage and the same key, in the same tab, stays in sync on its own, with or without `syncTabs`. Two components reading `'cart'` see the same cart, and an edit in either reaches the other at once. Keys stored in different backends are different states: `'cart'` in `localStorage` and `'cart'` in `sessionStorage` do not mix.

To keep other tabs in step too, add [`syncTabs`](/docs/cross-tab-sync).

## Defaults for new fields

Added a field to a persisted object? `mergeDefaults` fills the gaps in old data:

```ts
const [prefs] = useState({ theme: 'light', fontSize: 14 }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true // shallow: { ...defaults, ...stored }
})
```

The merge is **shallow**, and only happens when both the stored value and the initial value are plain objects. For deep or custom semantics, pass a function:

```ts
mergeDefaults: (stored, defaults) => ({
  ...defaults,
  ...stored,
  nested: { ...defaults.nested, ...stored.nested }
})
```

It runs after `parse`, `schema` and `migrate`, so it only ever sees a value that passed them.

## Nested edits and deepWatch

The state is a deep `ref`, so an in-place edit such as `cart.value.items.push(item)` updates the screen. It is not written to storage, though, until the value itself is replaced:

```ts
setCart((c) => ({ ...c, items: [...c.items, item] })) // written
cart.value = { ...cart.value, total: 3 }               // written
cart.value.items.push(item)                            // on screen, not stored
```

Pass `deepWatch: true` to persist nested edits too, including one made just before the component unmounts. It costs a deep watcher, which walks the value on every change.

## Reset, clear and undefined

```ts
const [filters, setFilters, { reset, clear }] = useState(defaultFilters, {
  persist: true,
  storageKey: 'filters'
})

reset() // back to the initial value, and that value is persisted
clear() // removes the storage entry and goes back to the initial value
```

The initial value is copied, never shared. Editing the state deeply leaves `defaultFilters` untouched, so `reset()` always goes back to the real defaults, and two states built from one constant stay independent. Plain objects and arrays are copied at any depth; class instances, functions and `markRaw` objects are kept as they are.

Setting `undefined` removes the entry instead of storing it. Instances in the same tab see `undefined` too; other tabs see the initial value, as a reload would.

## When something fails

Reading, writing and syncing never throw into your component. A full storage quota, a value that fails to parse or a serializer that throws are reported to `onError(error, context)`, with `context` one of `'read'`, `'write'` or `'sync'`. Without `onError`, they are logged with `console.warn`.

```ts
useState(initial, {
  persist: true,
  storageKey: 'big',
  onError: (error, context) => report(`storage ${context} failed`, error)
})
```
