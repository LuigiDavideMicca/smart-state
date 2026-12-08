# @smart-state/solid

A Solid signal that **remembers**: persistent (localStorage, sessionStorage, cookies or your own storage), shared by key across components and tabs, with TTL expiry, versioned migrations, Standard Schema validation, debounced writes and SSR safety. Solid 1.8+ and Solid 2. **~3.9 kB** min+gzip, engine included.

[![npm](https://img.shields.io/npm/v/@smart-state/solid)](https://www.npmjs.com/package/@smart-state/solid)
[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@smart-state/solid)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com/solid](https://smart-state.luigimicca.com/solid)**

Part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): one engine ([`@smart-state/core`](../core)) and one stored format for React, Vue, Nuxt, Solid, Svelte and plain TypeScript.

## Installation

```bash
npm install @smart-state/solid
# or: pnpm add / bun add / yarn add
```

## Quick start

```tsx
import { createSmartState } from '@smart-state/solid'

function Counter() {
  const [count, setCount, { reset }] = createSmartState(0, { persist: true, storageKey: 'count', syncTabs: true })
  return (
    <>
      <button onClick={() => setCount((n) => n + 1)}>{count()}</button>
      <button onClick={reset}>reset</button>
    </>
  )
}
```

`createSmartState(initial, options)` returns `[value, setValue, controls]`, like `createSignal` with a third element:

- `value` is an `Accessor<T>`: call it in JSX, effects and memos, and they follow every change, from this component, another component on the same key, another framework on the page or another tab.
- `setValue(next)` takes a value or an updater (`n => n + 1`).
- `controls` has `reset()` (back to the initial value, persisted), `clear()` (remove the stored entry) and `flush()` (write a pending debounced value now).

Every `createSmartState` with the same `storageKey` is one store: no context, no provider. Inside a component or a root, the subscription ends with its owner; when the last user of a key goes, a pending write is flushed and the key is freed from memory.

## Options

The options of the whole family: `persist`, `storageKey`, `storageType` (`'local'` | `'session'`), `storage` (custom, e.g. `cookieStorage()`), `syncTabs` (`true`/`'storage'` or `'broadcast'`), `ttl`, `writeDebounce`, `serializer`, `schema` (Standard Schema: Zod 4, Valibot, ArkType…), `parse`, `version` + `migrate`, `mergeDefaults` and `onError`. They are documented once, in [`@smart-state/core`](../core#options), and on [the site](https://smart-state.luigimicca.com/docs).

```ts
const [user, setUser] = createSmartState(guest, {
  persist: true,
  storageKey: 'user',
  schema: User, // invalid stored data falls back to `guest`
  version: 2,
  migrate: (old, fromVersion) => (fromVersion === 1 ? upgrade(old) : undefined)
})
```

## SSR (SolidStart)

- **On the server** the accessor returns the initial value; storage is never touched and nothing is shared between requests.
- **While hydrating**, the client renders the initial value too, so the markup matches, and switches to the stored value once mounted.
- **Client-only renders** (a SPA, a client-side navigation) read storage at once, with no flash.
- For values the server must render right from the first byte, persist them with `cookieStorage()` and read them on the server with `readSmartCookie(cookieHeader, key)`, passing the result as the initial value.

## By key, and typed keys

`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `cookieStorage` and `readSmartCookie` are re-exported from the core. Type your keys once:

```ts
declare module '@smart-state/solid' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}
```

## Packaging

ESM only, like Solid. The code has no JSX and no server/browser split (it checks for a `window` at runtime), so the `solid`, `browser` and `node` export conditions all point at one file. Solid 2 moved a few APIs (`onMount` became `onSettled`, hydration has `isHydrating()`): the package looks them up instead of importing them by name, so one build serves both.

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
