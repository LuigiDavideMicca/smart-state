# @smart-state/react

React's `useState`, grown up: **persistent, shared across components and tabs, TTL expiry, versioned migrations, schema validation (Standard Schema), custom storage with a cookie adapter, debounced writes, SSR/Next.js-safe**, with no provider, zero third-party dependencies and **4.2 kB** min+gzip (engine included), or 2.6 kB from the [lite entry](#lite).

[![npm](https://img.shields.io/npm/v/@smart-state/react)](https://www.npmjs.com/package/@smart-state/react)
[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@smart-state/react)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com/react](https://smart-state.luigimicca.com/react)**: try persistence, tab sync, TTL and migrations in your browser.

Part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): the same engine ([`@smart-state/core`](../core)) and the same stored format for React, [Vue](../vue), [Nuxt](../nuxt), [Solid](../solid), [Svelte](../svelte) and plain TypeScript. **Coming from `smart-state`?** It is this package, renamed: see [Migrating](#migrating-from-smart-state).

If you searched for *"React useState with localStorage"*, *"persist state Next.js"*, *"share state between components without context"* or *"sync React state across tabs"*, this is that package, in one call.

## Installation

```bash
npm install @smart-state/react
# or: pnpm add / bun add / yarn add
```

Requires React `>= 18`.

## Quick start

```tsx
import { useSmartState } from '@smart-state/react'

function Counter() {
  const [count, setCount] = useSmartState(0)
  return <button onClick={() => setCount(c => c + 1)}>{count}</button>
}
```

Drop-in `useState` semantics — lazy initializer included — plus a third element with the controls: `reset()`, `clear()`, `flush()`, `hydrated()`, `onHydrated()`, `whenHydrated()`, `rehydrate()` and `persistent()` (is what I set being kept?).

## Persistence (and everything around it)

```tsx
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true
})
```

One call gives you: restore on load, write on change, cross-tab sync, and — because keyed state lives in a shared store — **every component using `storageKey: 'theme'` sees the same value instantly, with no Context provider**.

Stores are shared per key *and* backend: `storageKey: 'theme'` in `localStorage`, in `sessionStorage` and in a custom `storage` are three separate stores. A custom storage is told apart by its object, or by its `name` if it has one, so create it once, outside the component, and pass the same object everywhere. `cookieStorage()`, `indexedDBStorage()` and `urlStorage()` have a name and can be written inline. `getSmartState`, `useSmartSelector` & co. address the first storage a key was used in; pass `{ storageType: 'session' }` or `{ storage }` as the last argument to choose another. Components sharing a store should pass the same options and initial value: the first initial value wins while the key is in use (it is what `reset()`/`clear()` go back to), options from later components are merged in (so are options that change on a re-render, such as a new `onError` closure or a toggled `syncTabs`), and in development a `console.warn` flags the mismatch.

```tsx
// A session that expires on its own
useSmartState('', { persist: true, storageKey: 'token', ttl: 15 * 60 * 1000 })

// A draft that doesn't hammer storage on every keystroke
useSmartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

// A canvas saved twice a second while you drag, not once at the end
useSmartState([], { persist: true, storageKey: 'canvas', writeDebounce: throttle(500) })

// Everything but one field
useSmartState(account, { persist: true, storageKey: 'account', partialize: omit('user.token') })

// Non-JSON values (Set, Map, Date, NaN, BigInt…) need a serializer
useSmartState(new Set<string>(), {
  persist: true,
  storageKey: 'tags',
  serializer: {
    read: (raw) => new Set(JSON.parse(raw)),
    write: (v) => JSON.stringify([...v])
  }
})
```

Pending debounced writes are flushed on `pagehide` and when the tab is hidden (`visibilitychange`, often the last event a mobile browser fires before discarding a background tab), so closing or backgrounding the tab doesn't lose the last value. They are also flushed when the last component using the key unmounts, and on demand with `flush()` — say, right before a navigation or a submit that reads storage:

```tsx
const [draft, setDraft, { flush }] = useSmartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })

const send = () => {
  flush() // storage now holds the last keystroke
  submit()
}
```

**TTL** counts from the last *write*: every update renews it, reading doesn't (a sliding expiry on writes, not an absolute deadline from the first write). Once it elapses the value falls back to the initial value in memory too — open tabs reset on time and later reads get the initial value — and the entry is removed from storage, by the open tab or by the next read. `onExpire` is called when that happens. Setting the value it already holds renews the TTL too.

**`undefined`** can't be represented in JSON, so setting a persisted state to `undefined` removes the stored entry: the current tab sees `undefined`, a reload (or another tab) sees the initial value. The same goes for an entry removed from outside, including `localStorage.clear()` in another tab.

## Trust nothing from storage: validation and migrations

Storage data is user-editable and survives your releases — treat it as untrusted input. Hand over any [Standard Schema](https://standardschema.dev) validator — Zod 4, Valibot, ArkType, or your own — and anything invalid falls back to the initial value (and reaches `onError`):

```tsx
import { z } from 'zod'

const User = z.object({ name: z.string(), plan: z.enum(['free', 'pro']) })

const [user, setUser] = useSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User, // T is inferred from the schema output
  version: 2,
  migrate: (old, fromVersion) =>
    fromVersion === 1 ? upgradeV1(old) : undefined // undefined = discard
})
```

The schema runs on every read and cross-tab message, after `migrate`. A schema (and `migrate`) may be async: the stored value then arrives once it has settled. No schema library? The lighter `parse` option — any `(value: unknown) => T` that throws — does the same job; when both are provided, `schema` wins and `parse` is ignored. `version`/`migrate` upgrade values persisted by previous releases instead of crashing on old shapes. A migrated value is written back once, with the new `version` and its original expiry, so it is not migrated again on every load (in the browser only, and only when storage is available). A value stored with a *newer* `version` than the app's (say, after rolling back a release) is never passed to `migrate`: the initial value is used, `onError` receives the error (`'read'`, or `'sync'` for another tab), and the stored data is left untouched until the user sets a new value, so rolling forward again finds it intact.

With several versions behind you, `migrations()` runs one step per version, in order: `migrate: migrations({ 2: (old) => …, 3: (old) => … })`.

### Defaults for new fields

Shipped a new field? Old stored objects don't have it. `mergeDefaults: true` shallow-merges the stored object over your defaults — `{ ...defaults, ...stored }`, top level only — pass `mergeDeep` for nested objects, or your own `(stored, defaults) => T`. It applies only when both sides are plain objects and runs after `parse`/`schema`/`migrate`:

```tsx
useSmartState({ theme: 'light', density: 'normal' }, {
  persist: true,
  storageKey: 'prefs',
  mergeDefaults: true // stored { theme: 'dark' } hydrates as { theme: 'dark', density: 'normal' }
})
```

## Custom storage and the no-flash cookie recipe

`storage` accepts anything with `getItem`/`setItem`/`removeItem` and takes precedence over `storageType`. It may be async (IndexedDB, AsyncStorage): see `indexedDBStorage()` in `@smart-state/core/idb` and `useSmartHydrated`. The built-in `cookieStorage()` writes to `document.cookie`, which means **the server can read the value too**. Read it with `readSmartCookie` from `@smart-state/react/server` and hand it to the hook as the initial value: server and client then render the same thing, so there is nothing to flash and nothing to mismatch (Next.js App Router shown):

```tsx
// theme.tsx
'use client'
import { useSmartState, cookieStorage } from '@smart-state/react'

export type Theme = 'light' | 'dark'

export const useTheme = (initial: Theme = 'light') =>
  useSmartState<Theme>(initial, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 })
  })

export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useTheme(initial)
  return <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme}</button>
}
```

```tsx
// app/layout.tsx — Server Component
import { headers } from 'next/headers'
import { readSmartCookie } from '@smart-state/react/server'
import { ThemeToggle, type Theme } from './theme'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = readSmartCookie<Theme>((await headers()).get('cookie'), 'theme') ?? 'light'
  return (
    <html lang="en" className={theme}>
      <body>
        <ThemeToggle initial={theme} />
        {children}
      </body>
    </html>
  )
}
```

The server renders the right class and the right toggle in the first byte, and hydration starts from the same value. Without the server-provided initial value the page is still correct, but hydration renders `'light'` first and switches to the stored theme right after (see [Next.js / SSR](#nextjs--ssr)), so anything that syncs the theme from an effect would flicker. Only the *first* component to use a key sets its initial value, so pass the server value to the component that renders first (or to all of them).

`readSmartCookie(cookieHeader, key, options?)` takes the raw `Cookie` request header (`headers().get('cookie')`, `request.headers.get('cookie')`, `req.headers.cookie`), URI-decodes the value, understands the TTL/version envelope and runs the same `serializer`/`version`/`migrate`/`schema`/`parse` options as the hook; it returns `undefined` when the cookie is missing, expired or invalid.

In a Server Component, import it from **`@smart-state/react/server`**. The main `@smart-state/react` entry ships with a `'use client'` directive (it holds the hooks), so in the Next.js App Router everything a Server Component imports from it is a client reference: calling `readSmartCookie` from there throws *"Attempted to call readSmartCookie() from the server but readSmartCookie is on the client"*. `@smart-state/react/server` has no directive and no React: it exports `readSmartCookie`, `readSmartCookieAsync`, `cookieStorage`, `configureSmartState` and the types (`DecodeOptions`, `Serializer`, `StandardSchemaV1`, `StorageLike`, `CookieStorageOptions`, `SmartStateRegistry`), and registry augmentation on `'@smart-state/react'` types its keys too. Outside React Server Components (route handlers, middleware, Pages Router `getServerSideProps`, any Node server, client code) the root export works as well.

`cookieStorage` is SSR-safe on its own: without a `document`, reads return `null` and writes no-op. A malformed cookie value reads as `null`, and a value over the browser's 4 KB cookie limit throws, so it reaches `onError` instead of being dropped silently. Options: `days` (365), `maxAge` in seconds (wins over `days`), `partitioned` (for a cookie in a cross-site iframe), `path` (`/`), `domain` (current host), `sameSite` (`lax`), `secure` (`false`, and always on with `sameSite: 'none'`). The same options return the same storage object.

## Cross-tab sync, two transports

`syncTabs: true` (or `'storage'`) uses the `storage` event: zero setup, `localStorage` only (with a custom storage, `true` means `'broadcast'`). `syncTabs: 'broadcast'` uses a `BroadcastChannel` named after the key — `vss:<key>` for `localStorage`, `vss:session:<key>` for `sessionStorage`, `vss:<name>:<key>` for a storage with a `name`, so states on the same key in different storages stay apart (every adapter of the family uses these names, so React, Vue, Solid and Svelte tabs sync with each other) — which also covers `sessionStorage` and custom storage backends:

```tsx
useSmartState('draft', { persist: true, storageKey: 'draft', storageType: 'session', syncTabs: 'broadcast' })
```

`sessionStorage` is per tab, so a value received over the channel is also written to the receiving tab's `sessionStorage` (without being broadcast again): a reload shows it. The channel closes cleanly when the last subscriber unmounts, and storage is re-read when the first one mounts again, so messages missed in between aren't lost. Where `BroadcastChannel` doesn't exist the option silently degrades to the `storage`-event path.

## Fine-grained subscriptions

Re-render only on the slice you care about:

```tsx
const itemCount = useSmartSelector<Cart, number>('cart', (cart) => cart?.items.length ?? 0)
```

A selector that builds an object or an array needs `shallowEqual` as its third argument. Inline selectors and `isEqual` functions are fine: the latest ones are used on every render, so selectors that close over props stay correct. A selector may mount before the component owning the key: it sees `undefined` until the owning `useSmartState` mounts, then updates. On the server and while hydrating it renders `selector(undefined)` — the same on both sides, so there is no mismatch — and switches to the stored value right after hydration. Where a value must render on the server, read it with `useSmartState`.

`useSmartHydrated('cart')` says whether a key has read its stored value, for UI that must not show the initial one: useful with an [async storage](https://smart-state.luigimicca.com/docs/async-storage).

And listen from anywhere, React or not (also before any component uses the key):

```ts
const unsubscribe = subscribeSmartState<Cart>('cart', (cart) => analytics.track(cart))
```

## Obsessively typed

- **Impossible states don't compile**: `persist: true` *requires* `storageKey`; `ttl`, `syncTabs`, `serializer`, `version` only exist alongside `persist` — using them without it is a type error, not a runtime surprise.
- **Typed keys via declaration merging**: augment the registry once and every keyed API becomes fully typed:

```ts
declare module '@smart-state/react' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Cart
  }
}

getSmartState('theme') // 'light' | 'dark' | undefined — no generics needed
readSmartCookie(cookie, 'theme') // 'light' | 'dark' | undefined
setSmartState('theme', 'dark') // value inferred and autocompleted as 'light' | 'dark'
```

  Registered keys are typed for inference, not enforcement: the untyped `string` overload stays available for keys outside the registry, so a wrong value on a registered key (`setSmartState('theme', 'blue')`) still compiles, through that overload.

- Built with the strictest TypeScript settings (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`) and shipped with type-level tests.

## Next.js / SSR

Safe by design, App Router and Pages Router alike, with no `typeof window` guards in your code:

- **The server never shares state between requests.** On the server each component renders the initial value it was given in that render; `setState` during a server render only affects that render, and nothing is kept in module-level memory. `getSmartState` returns `undefined` and `setSmartState` is a no-op on the server; `useSmartSelector` renders `selector(undefined)`.
- **Hydration renders the initial value**, exactly like the server, and switches to the stored value right after: no hydration mismatch. Pass a server-provided initial value (see the [cookie recipe](#custom-storage-and-the-no-flash-cookie-recipe)) to start from the right value.
- **Client-only renders read storage synchronously**: a Vite SPA, a client-side navigation or anything mounted after hydration shows the stored value in its first frame, with no flash.
- The main entry ships with a `'use client'` directive, so Server Components can import it as a client boundary — but they cannot *call* anything from it. To read a cookie in a Server Component, import `readSmartCookie` from `@smart-state/react/server` (see the [cookie recipe](#custom-storage-and-the-no-flash-cookie-recipe)).

## Outside React

```ts
import { getSmartState, setSmartState, resetSmartState, clearSmartState } from '@smart-state/react'

setSmartState('theme', 'dark') // every subscribed component re-renders

// on logout, from an API client or a router guard
clearSmartState('token') // entry removed, components back to the initial value
resetSmartState('filters') // back to the initial value, persisted
```

Handy in event handlers, analytics glue or non-React islands. They address a key a `useSmartState` has used: before the first one mounts, `getSmartState` returns `undefined` and `setSmartState`, `resetSmartState` and `clearSmartState` do nothing (on the server too). `declareSmartState(initial, options)` makes a key known without a component, and `loadSmartState(key)` resolves with its value once storage has been read.

Also exported: `loadSmartState` and `declareSmartState` (a key without a component), `clearSmartStates` and `smartStateKeys` (every key), `pauseSmartStates` and `resumeSmartStates` ([cookie consent](https://smart-state.luigimicca.com/docs/consent)), `configureSmartState` ([a key prefix, one `onError`, workers](https://smart-state.luigimicca.com/docs/app-settings)), `memoryStorage`, `fallbackStorage` and `refreshStorage`, `readSmartCookieAsync`, and the helpers `pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle` and `migrations`.

### Memory

A key's store lives only while something uses it: a mounted component, a `useSmartSelector` or a `subscribeSmartState` listener. When the last one goes, a pending debounced write is flushed and the store is freed, so apps with ever-changing keys (`draft-${id}`) don't grow. The key's options and initial value are remembered, so after that:

- `getSmartState` reads the value from storage (decoded with the same options: a value changed by another tab meanwhile is seen, an expired one reads as the initial value);
- `setSmartState`, `resetSmartState` and `clearSmartState` write storage as before, at once even with `writeDebounce` (there is no component left to wait for);
- the next component to mount the key starts a fresh store: its own initial value and options apply, and anything that only lived in memory is gone — a value set to `undefined` (which removes the entry) comes back as the initial value, and a value storage refused to write (quota) is lost.

## Sharing state across frameworks

Every package of the family writes the exact same storage envelope (`{"__vss":1,…}`, TTL and version included), locked by byte-level fixture tests shared by all of them: a React island and a Vue, Solid or Svelte widget on the same origin read each other's persisted state out of the box. In one page they share one store per key, whatever the framework. To hold a key from plain TypeScript, use `createSmartState`, exported here too.

## Lite

`@smart-state/react/lite` has the same hooks and by-key functions on an engine about a third smaller: a value, a synchronous storage, a serializer and `syncTabs` over the `storage` event. It has no `ttl`, versions, validation, debounce, `partialize`, `BroadcastChannel` or async storage: those options are ignored, with a warning in development. If anything on the page uses a main entry, the full engine serves every state. [More](https://smart-state.luigimicca.com/docs/lite).

## Opt-in entries of the core

`@smart-state/core/url` ([state in the URL](https://smart-state.luigimicca.com/docs/url-state)), `/history` ([undo and redo](https://smart-state.luigimicca.com/docs/history)), `/idb` ([IndexedDB](https://smart-state.luigimicca.com/docs/async-storage)), `/serializers`, `/compress`, `/crypto` and `/devtools` work with these hooks as they are. In React Native, pass AsyncStorage as `storage`: the engine is written for it and tested in a window without events, not on a device.

## How it compares

Sizes are the tree-shaken import, min+gzip, measured with esbuild.

| | `@smart-state/react` | `zustand` + `persist` | `use-local-storage-state` | hand-rolled hook |
| --- | :-: | :-: | :-: | :-: |
| Bundle size | 4.2 kB (2.6 kB lite), zero third-party deps | ~1.4 kB (zustand + persist) | ~0.7 kB | 0 kB — you maintain it |
| TTL / expiry | ✅ | ❌ | ❌ | you write it |
| Versioned migrations | ✅ | ✅ | ❌ | you write it |
| Validation (Standard Schema / `parse`) | ✅ | ❌ (bring your own) | ❌ | you write it |
| Debounced writes + flush on page hide | ✅ | ❌ | ❌ | you write it |
| Shared state, no provider | ✅ | ✅ (store API) | ✅ | you write it |
| Cross-tab sync | ✅ storage + broadcast | a recipe in the docs | ✅ storage event | you write it |
| Custom storage | ✅ sync + async | ✅ sync + async | ❌ | you write it |
| Cookie/SSR no-flash recipe | ✅ built-in `cookieStorage` | possible via custom storage | ❌ | you write it |

To be fair: zustand's persist middleware is excellent and small — custom and async storage, `partialize`, versioned `migrate` and hydration hooks, on a store you already use. If your state lives in a zustand store, persist it there. `@smart-state/react` is a drop-in `useState` with the same features, plus TTL, validation on every read, debounced writes, encryption and a cookie recipe, in a format every framework of the family reads.

Built on `useSyncExternalStore`: concurrent-mode correct, tearing-safe, and re-renders only the components that use the key.

## Options

| Option          | Type                                     | Default        | Description                                                        |
| --------------- | ---------------------------------------- | -------------- | ------------------------------------------------------------------ |
| `persist`       | `boolean`                                | `false`        | Persist to web storage (requires `storageKey`).                    |
| `storageKey`    | `string`                                 | —              | Storage key; also the sharing key across components.               |
| `storageType`   | `'local' \| 'session'`                   | `'local'`      | Which storage to use.                                              |
| `storage`       | `AsyncStorageLike`                       | —              | Custom storage, sync or async; wins over `storageType`.            |
| `syncTabs`      | `boolean \| 'storage' \| 'broadcast'`    | `false`        | Sync across tabs via the `storage` event or a BroadcastChannel.    |
| `ttl`           | `number`                                 | —              | Milliseconds a persisted value stays fresh after its last write.   |
| `onExpire`      | `() => void`                             | —              | Called when the value expires.                                      |
| `writeDebounce` | `number`, or `throttle(ms)`              | —              | Debounce (`0`: once per tick) or throttle storage writes; flushed on page hide, unmount, `flush()`. |
| `partialize`    | `(value) => Partial<T>`                  | —              | Persist only part of the value: `pick()`, `omit()` or a function.   |
| `serializer`    | `{ read(raw): T; write(value): string }` | JSON           | Custom (de)serialization, sync or async (needed for Set, Map, Date, NaN…).        |
| `onError`       | `(error, context) => void`               | `console.warn` | Called on read/write/sync failures.                                |
| `parse`         | `(value: unknown) => T`                  | —              | Validate untrusted data from storage/sync (throw to reject).       |
| `schema`        | `StandardSchemaV1<unknown, T>`           | —              | Standard Schema validator, sync or async; wins over `parse`.       |
| `mergeDefaults` | `boolean \| (stored, defaults) => T`     | `false`        | Merge stored plain objects over the defaults (`true` = shallow).   |
| `version`       | `number`                                 | —              | Schema version of the persisted value.                             |
| `migrate`       | `(value, fromVersion) => T \| undefined` | —              | Upgrade older persisted values; undefined discards them. `migrations()` builds one from steps. |

Also exported: `cookieStorage(options)` and `readSmartCookie(cookieHeader, key, options?)` (see the [cookie recipe](#custom-storage-and-the-no-flash-cookie-recipe); in Server Components import them from `@smart-state/react/server`), plus `useSmartSelector`, `useSmartHydrated`, `createSmartState`, `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState` and `subscribeSmartState`, and [the rest of the functions](#outside-react).

Coming from `useLocalStorage`? See [from usehooks-ts](https://smart-state.luigimicca.com/docs/from-usehooks-ts). Coming from 1.0? See [moving to 1.1](https://smart-state.luigimicca.com/docs/migrate-1.1).

## Migrating from `smart-state`

`smart-state` is this package under its old name. Its last release, 0.5.0, re-exports `@smart-state/react`, so nothing breaks; to move:

```bash
npm uninstall smart-state
npm install @smart-state/react
```

| Before | After |
| --- | --- |
| `from 'smart-state'` | `from '@smart-state/react'` |
| `from 'smart-state/server'` | `from '@smart-state/react/server'` |
| `declare module 'smart-state' { interface SmartStateRegistry … }` | `declare module '@smart-state/react' { … }` |

The API, the options and the stored data are the same: values persisted by `smart-state` read as before. The full guide, for every framework: [MIGRATING.md](../../MIGRATING.md).

## Development

In the [monorepo](https://github.com/LuigiDavideMicca/smart-state), with Bun ≥ 1.4.5:

```bash
bun install
bun run --filter @smart-state/react test
bun run typecheck && bun run build && bun run size
```

## Background

What goes wrong with `localStorage` plus `useState` once server rendering, multiple tabs and stale data show up, and the reasoning behind this API: [Persistent state in React and Next.js](https://luigimicca.com/en/blog/persistent-state-in-react-and-nextjs).

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
