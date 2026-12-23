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
): [Accessor<T>, SetSmartState<T>, { reset(): void; clear(): void; flush(): void }]
```

Like `createSignal`: read with `value()`, write with `setValue(next)` or an updater. Takes the [shared options](/docs/api#options).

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
- **Solid 1 and 2.** The APIs that moved between them (`onMount` and `onSettled`, the hydration flag) are looked up at runtime, so one build serves both.

## `destroy()` and a changing key

The controls carry `destroy()`: inside a component or root, the owner's cleanup calls it; for a state made outside any owner, call it yourself to let go of its key. `storageKey` may be an accessor: the state follows the key it names, and the old key keeps what it had. The controls also carry `hydrated()`, `onHydrated()` and `rehydrate()`.

## By key, cookies

`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `cookieStorage` and `readSmartCookie`, re-exported from the core: see [By key](/docs/outside-react) and [Cookies and SSR](/docs/cookies-and-ssr).

## Types

`SmartSignal<T>`, `SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`.
