# smart-state

**State that remembers, in every framework.** One small engine for state that persists (localStorage, sessionStorage, cookies or your own storage), is shared by key with no provider, stays in sync across tabs, expires with a TTL, migrates old shapes, validates what comes back (Standard Schema) and debounces its writes. It is SSR-safe, each binding is [a few kB](#sizes) with the engine included, and a lite entry is about half that.

[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/LuigiDavideMicca/smart-state)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com](https://smart-state.luigimicca.com)**, and a site for each framework: [React](https://react-smart-state.luigimicca.com) · [Vue](https://vue-smart-state.luigimicca.com) · [Nuxt](https://nuxt-smart-state.luigimicca.com) · [Solid](https://solid-smart-state.luigimicca.com) · [Svelte](https://svelte-smart-state.luigimicca.com)

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## Which package?

| You use | Install | You get |
| --- | --- | --- |
| React, Next.js | [`@smart-state/react`](packages/react) | `useSmartState`, `useSmartSelector`, `useSmartHydrated`, `@smart-state/react/server` for Server Components |
| Vue 3.3+ | [`@smart-state/vue`](packages/vue) | `useState` → `[ref, set, controls]`, a reactive storage key, `deepWatch`, `SmartStatePlugin` |
| Nuxt 3 / 4 | [`@smart-state/nuxt`](packages/nuxt) | the module: auto-imported `useSmartState`, `useCookieStorage`, payload transfer, `nuxt.config` defaults |
| Solid 1.8+ / 2 | [`@smart-state/solid`](packages/solid) | `createSmartState` → `[accessor, setter, controls]` |
| Svelte 5 | [`@smart-state/svelte`](packages/svelte) | `smartState()` with a reactive `.current`, also a Svelte store |
| Anything else | [`@smart-state/core`](packages/core) | `createSmartState` → `get/set/subscribe/select/destroy` and the controls, by-key functions, `readSmartCookie` |

Every binding depends on `@smart-state/core`: in an app that uses several frameworks (a micro-frontend, an incremental migration, islands), there is one store per key, and they all see each other's writes at once.

## The same idea, five ways

```tsx
// React
const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```ts
// Vue
const [theme, setTheme] = useState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```tsx
// Solid
const [theme, setTheme] = createSmartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```svelte
<!-- Svelte -->
<script>
  const theme = smartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
</script>
<button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>{theme.current}</button>
```

```ts
// Plain TypeScript
const theme = createSmartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
theme.subscribe((value) => (document.documentElement.dataset.theme = value))
```

The rest has the same shape everywhere, under each framework's naming habits:

| | React | Vue | Nuxt | Solid | Svelte | Core |
| --- | --- | --- | --- | --- | --- | --- |
| State | `useSmartState` | `useState` (or `useSmartState`) | `useSmartState` | `createSmartState` | `smartState` | `createSmartState` |
| Slice of a key | `useSmartSelector` | `useSmartSelector` | `useSmartSelector` | `createSmartSelector` | `smartSelector` | `state.select` |
| Has a key hydrated? | `useSmartHydrated` | `useSmartHydrated` | `useSmartHydrated` | `createSmartHydrated` | `smartHydrated` | `state.hydrated()` |
| Lite engine | `/lite` | `/lite` | `lite: true` | `/lite` | `/lite` | `/lite` |

All five write the same bytes to storage (`"dark"`, or `{"__vss":1,"value":"\"dark\"","expires":…,"v":…}` with a TTL or a version), locked by fixture tests every package runs. A value saved by one reads the same in all the others, and on the server with `readSmartCookie`.

## What every package does

- **Persistence**: restore on load, write on change; `localStorage`, `sessionStorage`, `cookieStorage()`, `indexedDBStorage()` or any `getItem`/`setItem`/`removeItem`, sync or async.
- **Shared by key**: every user of a key in the page sees the same value; no context, no provider. A key is freed from memory when its last user leaves.
- **Cross-tab sync**: the `storage` event, or a `BroadcastChannel` that also covers sessionStorage and cookies.
- **TTL**: a value expires after its last write, in open tabs too.
- **Versioned migrations**: upgrade values stored by older releases; values from a newer release (after a rollback) are never downgraded.
- **Validation**: any Standard Schema (Zod 4, Valibot, ArkType) or a `parse` function; invalid data falls back to the initial value.
- **Debounced or throttled writes**, flushed when the page is hidden, when the last user leaves, or on demand.
- **SSR**: the server renders the initial value and never shares state between requests; cookies make the stored value available to the server, with no flash.
- **Typed keys**: augment `SmartStateRegistry` once and every by-key API is typed.
- **Selectors and hydration status**: update only when a slice changes; know when the stored value has arrived.
- **Only part of a value**: `partialize` with `pick()` and `omit()`, by path.
- **Consent**: `pauseSmartStates()` holds every write until the visitor agrees; `clearSmartStates()` deletes what was stored.
- **Opt-in entries of the core**: state in the URL, undo and redo, IndexedDB, `richJson` for Date/Map/Set/BigInt, compression, AES-GCM encryption with key rotation, and Redux DevTools with time travel.

What is stable, and what 1.1 changed, is in [the stability policy](https://smart-state.luigimicca.com/docs/stability); the stored format is stable across majors too. **Coming from 1.0: read [moving to 1.1](https://smart-state.luigimicca.com/docs/migrate-1.1)**, above all if you use `partialize` in Nuxt. Coming from 0.5: [upgrading to 1.0](https://smart-state.luigimicca.com/docs/migrate-1.0). Coming from another library: [usehooks-ts](https://smart-state.luigimicca.com/docs/from-usehooks-ts), [svelte-persisted-store](https://smart-state.luigimicca.com/docs/from-svelte-persisted-store).

## Coming from smart-state, vue-smart-state or nuxt-smart-state?

They are the same packages under new names. Their last releases (0.5.0) re-export the new ones, so nothing breaks today:

```bash
npm uninstall smart-state && npm install @smart-state/react
npm uninstall vue-smart-state && npm install @smart-state/vue
npm uninstall nuxt-smart-state && npm install @smart-state/nuxt
```

Then change the imports (`'smart-state'` → `'@smart-state/react'`, `'smart-state/server'` → `'@smart-state/react/server'`, `'vue-smart-state'` → `'@smart-state/vue'`) and, for Nuxt, `modules: ['@smart-state/nuxt']`. Stored data needs nothing. Every detail is in [MIGRATING.md](MIGRATING.md).

## Sizes

What an app's bundle gains from the import it writes, engine included, framework left out (esbuild, minified, gzip level 9). CI checks a budget for each import.

| Import | min+gzip | From `/lite` |
| --- | --- | --- |
| `useSmartState` from `@smart-state/react` | 4.1 kB | 2.6 kB |
| `useState` from `@smart-state/vue` | 5.1 kB | 3.6 kB |
| `createSmartState` from `@smart-state/solid` | 4.6 kB | 3.1 kB |
| `smartState` from `@smart-state/svelte` | 4.8 kB | 3.3 kB |
| `createSmartState` from `@smart-state/core` | 4.2 kB | 2.6 kB |
| `useSmartState` from `@smart-state/nuxt` | 6.8 kB | 5.3 kB (`lite: true`) |

The opt-in entries of `@smart-state/core` add: `/idb` 0.8 kB, `/crypto` 0.7 kB, `/serializers` 0.6 kB, `/compress` 0.5 kB, `/url` 0.6 kB, `/history` 0.4 kB.

## This repository

A Bun workspace (Bun ≥ 1.4.5). Published packages work with any package manager and any runtime that runs Node 18+.

```
packages/core          @smart-state/core      the engine, no framework
packages/react         @smart-state/react
packages/vue           @smart-state/vue
packages/nuxt          @smart-state/nuxt      TypeScript 6, for @nuxt/module-builder
packages/solid         @smart-state/solid
packages/svelte        @smart-state/svelte
packages/legacy/*      smart-state, vue-smart-state, nuxt-smart-state 0.5.0: re-exports
packages/conformance   one behaviour suite run against every binding (not published)
site/                  smart-state.luigimicca.com, a borgo app
```

```bash
bun install
bun run typecheck   # every package, type tests included
bun run test        # each package's own suite + the conformance suite
bun run build
bun run size        # the size budget of each import
bun run pack        # pack every package as it would be published, and check the tarballs
bun run smoke       # install the tarballs in fresh React, Vue, Nuxt, Solid and Svelte apps and build them
```

`bun test` runs the engine's framework-free tests (the envelope fixtures, decoding, cookies, the server); the bindings and the conformance suite run on Vitest, which provides the DOM (happy-dom), the Svelte compiler and React's and Vue's server renderers they need.

Releases: [release-please](https://github.com/googleapis/release-please) opens one release PR for all packages, linked to a single version; publishing to npm is a manual workflow. See [CHANGELOG.md](CHANGELOG.md).

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
