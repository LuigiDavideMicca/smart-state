---
title: "@smart-state/react"
description: useSmartState, useSmartSelector, useSmartHydrated, the by-key functions and @smart-state/react/server.
group: API
order: 230
---

```bash
npm install @smart-state/react
```

React 18+, with a `'use client'` banner on the main entry for the Next.js App Router, and a second entry, `@smart-state/react/server`, for Server Components. Formerly `smart-state`.

## `useSmartState`

```ts
function useSmartState<T>(
  initialValue: T | (() => T),
  options?: SmartStateOptions<T>
): [T, SetSmartState<T>, SmartStateControls]
```

Drop-in `useState` semantics: the same tuple, updater functions and lazy initializer, plus the [options](/docs/api#options) and the [controls](/docs/api#the-controls). Built on `useSyncExternalStore`: concurrent-safe, and only the components using a key re-render. On the server and while hydrating it renders the initial value; see [Cookies and SSR](/docs/cookies-and-ssr).

## `useSmartSelector`

```ts
function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean,
  from?: StorageRef
): S
```

Re-renders only when the selected slice changes. See [Slices and selectors](/docs/selectors).

## `useSmartHydrated`

```ts
function useSmartHydrated(storageKey: string, from?: StorageRef): boolean
```

`false` on the server, while hydrating and until an async storage answers; then `true`. See [hydration](/docs/hydration).

## Functions

The [functions of the family](/docs/api#functions) are re-exported from the core: by key (`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `loadSmartState`, `declareSmartState`), for the whole page (`clearSmartStates`, `smartStateKeys`, `pauseSmartStates`, `resumeSmartStates`, `configureSmartState`), storages (`cookieStorage`, `memoryStorage`, `fallbackStorage`, `refreshStorage`), cookies on the server (`readSmartCookie`, `readSmartCookieAsync`) and helpers (`pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle`, `migrations`). `createSmartState`, a state for code outside components, is exported too.

## `@smart-state/react/lite`

`useSmartState`, `useSmartSelector`, `useSmartHydrated` and the by-key functions on the [lite engine](/docs/lite).

## `@smart-state/react/server`

```ts
import { cookieStorage, readSmartCookie } from '@smart-state/react/server'
```

No `'use client'` and no React: a Server Component can call `readSmartCookie`. It also exports `readSmartCookieAsync`, `configureSmartState` (for the [key prefix](/docs/app-settings)) and the types `CookieStorageOptions`, `DecodeOptions`, `Serializer`, `SmartStateRegistry`, `StandardSchemaResult`, `StandardSchemaV1` and `StorageLike`.

## Types

`SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `SmartStateReturn<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `StorageRef`, `SmartStateConfig`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `AsyncStorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`.
