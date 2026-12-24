---
title: "@smart-state/solid"
description: "createSmartState for Solid 1.8+ and 2: an accessor, a setter and controls."
group: API
order: 260
---

```bash
npm install @smart-state/solid
```

solid-js 1.8+ and 2. ESM, with the `solid`, `browser` and `node` export conditions Solid's tooling looks for.

## `createSmartState`

```ts
function createSmartState<T>(
  initialValue: T | (() => T),
  options?: SmartStateOptions<T>
): [Accessor<T>, SetSmartState<T>, SmartStateControls & { destroy(): void }]
```

Like `createSignal`: read with `value()`, write with `setValue(next)` or an updater. Takes the [shared options](/docs/api#options) and gives the [shared controls](/docs/api#the-controls).

```tsx
import { createSmartState } from '@smart-state/solid'

function Volume() {
  const [volume, setVolume] = createSmartState(50, {
    persist: true,
    storageKey: 'volume',
    syncTabs: true,
    parse: (v) => (typeof v === 'number' ? v : 50),
  })
  return <input type="range" value={volume()} onInput={(e) => setVolume(e.currentTarget.valueAsNumber)} />
}
```

- **Ownership.** Inside a component or a `createRoot`, the subscription ends with its owner; a state created outside any owner lives for the session.
- **Server.** On the server it returns the initial value and never touches storage.
- **Hydration.** While hydrating it renders the initial value, as the server did, and switches to the stored one once mounted. Client-only renders read storage at once.
- **Solid 1 and 2.** The package imports only what both versions export, so one build serves both and your bundler keeps only the parts of `solid-js` it uses.

## `destroy()` and a changing key

The controls carry `destroy()`: inside a component or root, the owner's cleanup calls it; for a state made outside any owner, call it yourself to let go of its key. `storageKey` may be an accessor: the state follows the key it names, and the old key keeps what it had. Among the controls, `hydrated()` and `persistent()` are reactive.

## `createSmartSelector` and `createSmartHydrated`

```ts
function createSmartSelector<T, S>(storageKey: string | Accessor<string>, selector: (value: T | undefined) => S, isEqual?: (a: S, b: S) => boolean, from?: StorageRef): Accessor<S>
function createSmartHydrated(storageKey: string | Accessor<string>, from?: StorageRef): Accessor<boolean>
```

A slice of a keyed state, and whether the key has [hydrated](/docs/hydration). See [selectors](/docs/selectors).

## Functions

The [functions of the family](/docs/api#functions) are re-exported from the core: by key (`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `loadSmartState`, `declareSmartState`), for the whole page (`clearSmartStates`, `smartStateKeys`, `pauseSmartStates`, `resumeSmartStates`, `configureSmartState`), storages (`cookieStorage`, `memoryStorage`, `fallbackStorage`, `refreshStorage`), cookies on the server (`readSmartCookie`, `readSmartCookieAsync`) and helpers (`pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle`, `migrations`). The core's own `createSmartState` has the same name as this package's, so import it from `@smart-state/core`.

## `@smart-state/solid/lite`

`createSmartState`, `createSmartSelector`, `createSmartHydrated` and the by-key functions on the [lite engine](/docs/lite).

## Types

`SmartSignal<T>`, `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `StorageRef`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`.
