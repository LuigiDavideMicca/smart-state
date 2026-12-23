---
title: "@smart-state/react"
description: useSmartState, useSmartSelector, the by-key functions and @smart-state/react/server.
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
): [T, SetSmartState<T>, { reset(): void; clear(): void; flush(): void }]
```

Drop-in `useState` semantics: the same tuple, updater functions and lazy initializer, plus the [options](/docs/api#options). Built on `useSyncExternalStore`: concurrent-safe, and only the components using a key re-render. On the server and while hydrating it renders the initial value; see [Cookies and SSR](/docs/cookies-and-ssr).

## `useSmartSelector`

```ts
function useSmartSelector<T, S>(
  storageKey: string,
  selector: (value: T | undefined) => S,
  isEqual?: (a: S, b: S) => boolean
): S
```

Re-renders only when the selected slice changes. See [Slices and selectors](/docs/selectors).

## `useSmartHydrated`

```ts
function useSmartHydrated(storageKey: string): boolean
```

`false` on the server, while hydrating and until an async storage answers; then `true`. See [hydration](/docs/hydration). The third element of `useSmartState` carries `hydrated()`, `onHydrated()` and `rehydrate()` too, and `flush()` returns a promise.

## By key

`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, re-exported from the core: see [By key, from anywhere](/docs/outside-react).

## Cookies

`cookieStorage` and `readSmartCookie`: see [Cookies and SSR](/docs/cookies-and-ssr).

## `@smart-state/react/server`

```ts
import { cookieStorage, readSmartCookie } from '@smart-state/react/server'
```

No `'use client'` and no React: a Server Component can call `readSmartCookie`. It also exports the types `CookieStorageOptions`, `DecodeOptions`, `Serializer`, `SmartStateRegistry`, `StandardSchemaResult`, `StandardSchemaV1` and `StorageLike`.

## Types

`SmartStateOptions<T>`, `PersistOptions<T>`, `EphemeralOptions`, `SmartStateReturn<T>`, `SetSmartState<T>`, `SmartStateControls`, `SmartStateRegistry`, `DecodeOptions<T>`, `Serializer<T>`, `StorageLike`, `CookieStorageOptions`, `StandardSchemaV1`, `StandardSchemaResult`.
