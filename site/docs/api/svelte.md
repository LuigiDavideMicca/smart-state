```bash
npm install @smart-state/svelte
```

Svelte 5.7+. Plain JavaScript (ESM), built on `createSubscriber` from `svelte/reactivity`: no rune in its source, so nothing for your build to compile, and it works in `.svelte` components, `.svelte.js`/`.svelte.ts` modules and on the server.

## `smartState`

```ts
function smartState<T>(initialValue: T | (() => T), options?: SmartStateOptions<T>): SmartState<T>
```

```svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: true })
</script>

<button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>
  {theme.current}
</button>
```

| Member | |
| --- | --- |
| `current` | The value: reading it in a template or an effect subscribes; assigning it sets it (a function is stored as a value, not called). |
| `initial` | The initial value. |
| `set(next)` | A value or an updater, as the store contract's `set`. |
| `update(fn)` | The store contract's `update`. |
| `subscribe(run)` | The store contract: `run(value)` now and on every change; returns the unsubscribe function. |
| `reset()`, `clear()`, `flush()` | The controls. |

`SmartState` is also a class: `new SmartState(initial, options)` is the same thing.

## A Svelte store, too

It satisfies the store contract, so `$theme` works in components, and it plugs into libraries and Svelte 4 style code that take a `Writable`.

## Lifetime

Reading `.current` in a template or an effect subscribes; when nothing reads it any more, the subscription ends and the key can be freed. With nothing reading it, `writeDebounce` has nothing to wait for and each write goes straight to storage.

## Server

On the server a state renders its initial value and never touches storage, and nothing is shared between requests. For the stored value on the first paint, read the cookie in a server `load`: see [Cookies and SSR](/docs/cookies-and-ssr).

## By key, cookies

`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `cookieStorage` and `readSmartCookie`, re-exported from the core.

## Types

`SmartState<T>`, `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`.
