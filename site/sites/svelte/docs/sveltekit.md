---
title: SvelteKit and SSR
description: What smartState does on the server, how hydration goes, and a cookie read in a server load so the page renders the stored value.
group: Guides
order: 60
---

`smartState` is safe in SvelteKit as it is: no `browser` check, no `onMount`, no `typeof window`. On the server it renders the initial value and never touches storage; in the browser it switches to the stored value once the page has hydrated. For the values the server itself must render, such as a theme on `<html>`, a cookie closes the last gap: the server reads it from the request and renders the stored value from the first byte.

## On the server

- **It renders the initial value.** There is no `localStorage` on the server, and a smart state does not pretend there is: `.current` is the initial value, storage is never read or written, and no channel or timer is opened.
- **A state in a component belongs to that render.** Setting it during server rendering affects that request only.
- **The by-key functions do nothing**: `getSmartState` returns `undefined`, and `setSmartState`, `resetSmartState` and `clearSmartState` are no-ops.
- **`cookieStorage()` is safe too**: without a `document`, it reads `null` and writes nothing.

## Hydration

While a page hydrates, `.current` is the initial value, as on the server, so the markup matches. Once the component is mounted it switches to the stored value, and what reads it updates. For a counter or a draft, that is fine. For something the whole page depends on (a theme, a locale, a layout choice), the user sees the change happen: that is the flash the cookie recipe removes.

Whatever renders in the browser only (a page with `export const ssr = false`, a Vite app, the pages SvelteKit renders on a client-side navigation) reads storage before its first paint and shows the stored value straight away.

## The cookie recipe

Persist the value in a cookie with `cookieStorage()`. The cookie travels with every request, so the server can read it with `readSmartCookie`, and the state starts from what the server read. Server and browser render the same thing.

### Read it in a server load

```ts title=src/routes/+layout.server.ts
import { readSmartCookie } from '@smart-state/svelte'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = ({ request }) => ({
  theme: readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ?? 'light',
})
```

`readSmartCookie` takes the raw `Cookie` header and decodes the value the way the browser does: it opens the ttl and version envelope and runs `serializer`, `version`, `migrate`, `schema` and `parse` when you pass them as a third argument. It returns `undefined` when the cookie is missing, expired or invalid. With an async schema or serializer, use `await readSmartCookieAsync(…)`. SvelteKit's `cookies.get` would hand you the raw string instead, envelope and all.

### Start the state from it

```svelte title=src/routes/+layout.svelte
<script lang="ts">
  import { cookieStorage, smartState } from '@smart-state/svelte'
  import type { LayoutProps } from './$types'

  let { data, children }: LayoutProps = $props()

  // 'light' | 'dark', from the load's return type
  const theme = smartState(() => data.theme, {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })

  $effect(() => {
    document.documentElement.dataset.theme = theme.current
  })
</script>

<button onclick={() => (theme.current = theme.current === 'dark' ? 'light' : 'dark')}>
  {theme.current}
</button>

{@render children()}
```

The initial value is a function: `smartState` calls it once, so it reads `data.theme` once, by design. The server renders the stored theme; in the browser the state starts from the same value and then reads the same cookie. Every other component using `storageKey: 'theme'` with `cookieStorage()` shares this value.

### Or render it into app.html

The `$effect` above sets `data-theme` after hydration. To have it in the very first byte, on `<html>` itself, read the cookie in a `handle` hook and fill in a placeholder of your own in `app.html`:

```html title=src/app.html
<!doctype html>
<html lang="en" data-theme="%theme%">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
```

```ts title=src/hooks.server.ts
import type { Handle } from '@sveltejs/kit'
import { readSmartCookie } from '@smart-state/svelte'

export const handle: Handle = async ({ event, resolve }) => {
  const theme = readSmartCookie<'light' | 'dark'>(event.request.headers.get('cookie'), 'theme') ?? 'light'
  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('%theme%', theme),
  })
}
```

CSS keyed on `[data-theme='dark']` is then right before any JavaScript runs.

### Cookie options

`cookieStorage(options)` takes `days` (365), `maxAge` (seconds; wins over `days`), `partitioned` (for a cookie in a cross-site iframe), `path` (`'/'`), `domain` (the current host), `sameSite` (`'lax'`) and `secure` (`false`, and always on with `sameSite: 'none'`). Calls with the same options return the same storage, so states built from separate calls stay in step. A value over the 4 KB cookie limit throws when written, and the error reaches `onError`. [The API reference](/docs/api#cookiestorage) has the table.

## Cookies or localStorage

Cookies travel with every request to your origin, so keep them for small values the server renders: a theme, a locale, a sidebar that is open or closed, a dismissed banner. A cart, a draft or a list of recently viewed items belongs in `localStorage`, where they cost nothing per request and the brief update on hydration is no problem.

## Module-level state on the server

A state exported from a module, like `export const theme = smartState(…)` in `src/lib/theme.ts`, is created once per server process, not once per request. Reading it on the server is safe: it always holds the initial value. Setting it on the server, in a `load` function or while rendering, would change it for every request that follows, the classic SvelteKit shared-state mistake. Set module-level states only in the browser, from event handlers and effects, and pass per-request values through `data`, as the recipe above does.

## Prerendered pages

A prerendered page (`export const prerender = true`, `adapter-static`) is built once, without a user's request, so there is no cookie to read: it ships the initial value, and the browser switches to the stored one as it hydrates. Use the cookie recipe on pages that are rendered per request.
