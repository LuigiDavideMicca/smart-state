# @smart-state/svelte

Svelte 5 state that **remembers**: a reactive `.current` that persists (localStorage, sessionStorage, cookies or your own storage), is shared by key across components and tabs, with TTL expiry, versioned migrations, Standard Schema validation, debounced writes and SSR safety. It is also a Svelte store. **~3.8 kB** min+gzip, engine included.

[![npm](https://img.shields.io/npm/v/@smart-state/svelte)](https://www.npmjs.com/package/@smart-state/svelte)
[![ci](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml/badge.svg)](https://github.com/LuigiDavideMicca/smart-state/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@smart-state/svelte)](./LICENSE)

**Docs and live demos: [smart-state.luigimicca.com/svelte](https://smart-state.luigimicca.com/svelte)**

Part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): one engine ([`@smart-state/core`](../core)) and one stored format for React, Vue, Nuxt, Solid, Svelte and plain TypeScript.

## Installation

```bash
npm install @smart-state/svelte
# or: pnpm add / bun add / yarn add
```

Requires Svelte `>= 5.7` (for `createSubscriber`).

## Quick start

```svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: true })
</script>

<button onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}>
  {theme.current}
</button>
<button onclick={theme.reset}>reset</button>
```

`smartState(initial, options)` returns a `SmartState<T>`:

| Member | What it does |
| --- | --- |
| `.current` | The value. Reactive in templates, `$derived` and `$effect`; assign it to set. |
| `set(next)` / `update(fn)` | Set a value or update it from the current one. |
| `subscribe(run)` | The Svelte store contract: `$theme` works, and so does Svelte 4 style code. |
| `reset()` | Back to the initial value, persisted. |
| `clear()` | Remove the stored entry and go back to the initial value. |
| `flush()` | Write a pending debounced value now. |
| `initial` | The initial value. |

Every `smartState` with the same `storageKey` is one store, also with React, Solid and vanilla stores on the page, and a Vue `useState` follows it too. Create it in a component, or once in a shared `.svelte.ts`/`.ts` module and import it anywhere. It listens while something reads it (a template, an effect) and lets go when nothing does: a pending debounced write is flushed and the key is freed from memory. Debouncing needs a reader; without one each write goes straight to storage.

## Options

The options of the whole family: `persist`, `storageKey`, `storageType` (`'local'` | `'session'`), `storage` (custom, e.g. `cookieStorage()`), `syncTabs` (`true`/`'storage'` or `'broadcast'`), `ttl`, `writeDebounce`, `serializer`, `schema` (Standard Schema: Zod 4, Valibot, ArkType…), `parse`, `version` + `migrate`, `mergeDefaults` and `onError`. They are documented once, in [`@smart-state/core`](../core#options), and on [the site](https://smart-state.luigimicca.com/docs).

```ts
const draft = smartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })
const token = smartState('', { persist: true, storageKey: 'token', ttl: 15 * 60_000 })
```

## SSR (SvelteKit)

On the server `.current` is the initial value and storage is never touched. A state created in a component belongs to that render; one created at module level is a single object for every request the server handles, so do not set it while rendering on the server. In the browser storage is read at once. When the stored value differs from what the server rendered, Svelte updates the hydrated text; for values the server must render right from the first byte, persist them with `cookieStorage()` and read them in `load` with `readSmartCookie(request.headers.get('cookie'), key)`, passing the result as the initial value.

## By key, and typed keys

`getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `subscribeSmartState`, `cookieStorage` and `readSmartCookie` are re-exported from the core. Type your keys once:

```ts
declare module '@smart-state/svelte' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}
```

## Packaging

Built on [`createSubscriber`](https://svelte.dev/docs/svelte/svelte-reactivity#createSubscriber) from `svelte/reactivity`, the runes-era primitive for external sources (`MediaQuery` and `fromStore` use it). The source needs no rune, so it ships as plain ESM JavaScript, with a `svelte` export condition: nothing for your Svelte compiler to process, and it works the same in `.svelte` components, `.svelte.ts` modules and plain `.ts` files.

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
