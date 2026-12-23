---
title: "Examples: @smart-state/svelte in Svelte 5 and SvelteKit"
description: "Complete, copy-pasteable smartState examples: Vite, SvelteKit with a cookie, form drafts, ttl, migrations, shared modules, stores and typed keys."
h1: Examples you can
h1em: paste.
---

Each example is complete: create the files, install the package, run it. They use Svelte 5 runes and TypeScript, and every option they show is explained in [the guide](/docs).

## A Vite + Svelte 5 app

The smallest real setup: a new Vite project, one persisted preference, and an effect that applies it to the page.

```bash
npm create vite@latest my-app -- --template svelte-ts
cd my-app
npm install
npm install @smart-state/svelte
npm run dev
```

```ts title=src/lib/prefs.ts
import { smartState } from '@smart-state/svelte'

export type Prefs = { theme: 'light' | 'dark'; fontSize: number }

export const prefs = smartState<Prefs>(
  { theme: 'light', fontSize: 16 },
  {
    persist: true,
    storageKey: 'prefs',
    syncTabs: true, // change it in one tab, see it in all of them
    mergeDefaults: true, // fields added later get their defaults
  },
)
```

```svelte title=src/App.svelte
<script lang="ts">
  import { prefs } from './lib/prefs'

  $effect(() => {
    document.documentElement.dataset.theme = prefs.current.theme
    document.documentElement.style.fontSize = `${prefs.current.fontSize}px`
  })

  const toggle = () =>
    (prefs.current = { ...prefs.current, theme: prefs.current.theme === 'dark' ? 'light' : 'dark' })
</script>

<main>
  <h1>Preferences that remember</h1>

  <button onclick={toggle}>Theme: {prefs.current.theme}</button>

  <label>
    Text size: {prefs.current.fontSize}px
    <input
      type="range"
      min="12"
      max="24"
      value={prefs.current.fontSize}
      oninput={(e) => (prefs.current = { ...prefs.current, fontSize: e.currentTarget.valueAsNumber })}
    />
  </label>

  <button onclick={prefs.reset}>Back to the defaults</button>
</main>

<style>
  :global([data-theme='dark']) {
    color-scheme: dark;
  }
</style>
```

Reload: the theme and the size are still there. Open a second tab and change them in either.

## SvelteKit: the stored theme from the first byte

The server reads the theme from a cookie and renders it, so the page never flashes the default. The hook puts it on `<html>` before any JavaScript runs; the layout starts the state from the same cookie.

```bash
npx sv create my-app
cd my-app
npm install @smart-state/svelte
```

```ts title=src/lib/theme.ts
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'theme'
export const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark'
export const parseTheme = (value: unknown): Theme => {
  if (!isTheme(value)) throw new Error('not a theme')
  return value
}
```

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
import { THEME_KEY, parseTheme } from '$lib/theme'

export const handle: Handle = async ({ event, resolve }) => {
  const theme = readSmartCookie(event.request.headers.get('cookie'), THEME_KEY, { parse: parseTheme }) ?? 'light'
  event.locals.theme = theme
  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('%theme%', theme),
  })
}
```

```ts title=src/app.d.ts
import type { Theme } from '$lib/theme'

declare global {
  namespace App {
    interface Locals {
      theme: Theme
    }
  }
}

export {}
```

```ts title=src/routes/+layout.server.ts
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = ({ locals }) => ({ theme: locals.theme })
```

```svelte title=src/routes/+layout.svelte
<script lang="ts">
  import { cookieStorage, smartState } from '@smart-state/svelte'
  import { THEME_KEY, parseTheme } from '$lib/theme'
  import type { LayoutProps } from './$types'

  let { data, children }: LayoutProps = $props()

  // a function: read data.theme once, as the initial value
  const theme = smartState(() => data.theme, {
    persist: true,
    storageKey: THEME_KEY,
    storage: cookieStorage({ days: 365 }),
    parse: parseTheme, // a hand-edited cookie falls back to the default
    syncTabs: 'broadcast', // a cookie is custom storage: broadcast reaches other tabs
  })

  $effect(() => {
    document.documentElement.dataset.theme = theme.current
  })
</script>

<header>
  <button onclick={() => (theme.current = theme.current === 'dark' ? 'light' : 'dark')}>
    {theme.current === 'dark' ? 'Light' : 'Dark'} mode
  </button>
</header>

{@render children()}
```

Style the dark theme with a `[data-theme='dark']` selector in your global CSS, and it applies from the first paint.

The server and the browser read the same cookie with the same `parse`, so they always agree. The first visit has no cookie and renders `'light'`; the first click writes it.

## A form draft that survives a reload

A contact form that keeps what the user typed through a reload, a closed tab or a crash. `bind:value` assigns `.current` on every keystroke; `writeDebounce` writes storage once the typing pauses.

```svelte title=src/lib/ContactForm.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const draft = { persist: true, writeDebounce: 400 } as const

  const subject = smartState('', { ...draft, storageKey: 'contact:subject' })
  const message = smartState('', { ...draft, storageKey: 'contact:message' })

  let status = $state<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const words = $derived(message.current.trim().split(/\s+/).filter(Boolean).length)

  async function send(event: SubmitEvent) {
    event.preventDefault()
    subject.flush()
    message.flush()
    status = 'sending'
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ subject: subject.current, message: message.current }),
    })
    if (!res.ok) {
      status = 'failed' // the draft is still saved: nothing to retype
      return
    }
    subject.clear()
    message.clear()
    status = 'sent'
  }
</script>

<form onsubmit={send}>
  <label>
    Subject
    <input bind:value={subject.current} required />
  </label>

  <label>
    Message
    <textarea bind:value={message.current} rows="8" required></textarea>
  </label>

  <p>{words} words, saved as you type</p>

  <button disabled={status === 'sending'}>Send</button>
  {#if status === 'sent'}<p>Thanks, we got it.</p>{/if}
  {#if status === 'failed'}<p>That did not go through. Your message is still here.</p>{/if}
</form>
```

Two primitive states bind directly. For one object holding every field, see [fields of an object](/docs/runes#fields-of-an-object).

## A banner dismissed for a week

`ttl` counts from the last write: dismissing the banner writes once, and seven days later it comes back by itself, in every tab.

```svelte title=src/lib/Announcement.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const DAY = 24 * 60 * 60_000

  const dismissed = smartState(false, {
    persist: true,
    storageKey: 'announcement:2026-12',
    ttl: 7 * DAY,
    syncTabs: true,
  })
</script>

{#if !dismissed.current}
  <aside class="banner">
    <p>New: export your reports as CSV.</p>
    <button onclick={() => (dismissed.current = true)} aria-label="Dismiss">×</button>
  </aside>
{/if}
```

Name the key after the announcement: the next one gets a new key and shows to everyone, and the old entry expires from storage on its own.

## A versioned shape, validated

Release 1 stored `{ dark: boolean }`. Release 2 needs a third option, `'system'`, and a density setting. `version` and `migrate` upgrade what users already have, once; the Zod schema rejects anything else.

```bash
npm install zod
```

```ts title=src/lib/settings.ts
import { z } from 'zod'
import { smartState } from '@smart-state/svelte'

export const Settings = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  density: z.enum(['compact', 'comfortable']),
})
export type Settings = z.infer<typeof Settings>

export const settings = smartState<Settings>(
  { theme: 'system', density: 'comfortable' },
  {
    persist: true,
    storageKey: 'settings',
    version: 2,
    schema: Settings,
    migrate: (old, fromVersion) => {
      // release 1 stored no version, so its values arrive as version 0
      if (fromVersion === 0 && typeof old === 'object' && old !== null && 'dark' in old) {
        return { theme: old.dark ? 'dark' : 'light', density: 'comfortable' }
      }
      return undefined // anything else: start from the defaults
    },
    onError: (error, context) => console.warn(`settings ${context}:`, error),
  },
)
```

```svelte title=src/lib/Settings.svelte
<script lang="ts">
  import { settings, type Settings } from './settings'

  const themes: Settings['theme'][] = ['light', 'dark', 'system']
</script>

<fieldset>
  <legend>Theme</legend>
  {#each themes as theme (theme)}
    <label>
      <input
        type="radio"
        name="theme"
        checked={settings.current.theme === theme}
        onchange={() => (settings.current = { ...settings.current, theme })}
      />
      {theme}
    </label>
  {/each}
</fieldset>

<label>
  <input
    type="checkbox"
    checked={settings.current.density === 'compact'}
    onchange={(e) =>
      (settings.current = { ...settings.current, density: e.currentTarget.checked ? 'compact' : 'comfortable' })}
  />
  Compact
</label>
```

A user coming from release 1 with `{"dark":true}` in storage opens release 2 and sees `{ theme: 'dark', density: 'comfortable' }`; it is written back as version 2 at once, so the migration runs only once. A value someone edited by hand into `{"theme":"blue"}` fails the schema and reads as the defaults.

## Shared state in a .svelte.ts module

One module owns the cart: the persisted items, the functions that change them, and an effect helper for the page title. Every component imports what it needs; they all see one cart, kept across reloads and tabs. The file is `.svelte.ts` because it uses `$effect`.

```ts title=src/lib/cart.svelte.ts
import { smartState } from '@smart-state/svelte'

export type Item = { id: string; name: string; price: number; qty: number }

export const cart = smartState<Item[]>([], {
  persist: true,
  storageKey: 'cart',
  syncTabs: true,
})

export function add(item: Omit<Item, 'qty'>) {
  cart.set((items) =>
    items.some((i) => i.id === item.id)
      ? items.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i))
      : [...items, { ...item, qty: 1 }],
  )
}

export function remove(id: string) {
  cart.set((items) => items.filter((i) => i.id !== id))
}

export const count = () => cart.current.reduce((n, i) => n + i.qty, 0)
export const total = () => cart.current.reduce((sum, i) => sum + i.price * i.qty, 0)

/** Call from a component's script: keeps the tab title in step with the cart. */
export function cartInTitle(base: string) {
  $effect(() => {
    const n = count()
    document.title = n > 0 ? `(${n}) ${base}` : base
  })
}
```

```svelte title=src/lib/AddToCart.svelte
<script lang="ts">
  import { add, type Item } from './cart.svelte.js'

  let { product }: { product: Omit<Item, 'qty'> } = $props()
</script>

<button onclick={() => add(product)}>Add {product.name}</button>
```

```svelte title=src/lib/CartSummary.svelte
<script lang="ts">
  import { cart, cartInTitle, remove, total } from './cart.svelte.js'

  cartInTitle('Shop')
</script>

{#if cart.current.length === 0}
  <p>Your cart is empty.</p>
{:else}
  <ul>
    {#each cart.current as item (item.id)}
      <li>
        {item.qty} × {item.name}
        <button onclick={() => remove(item.id)}>Remove</button>
      </li>
    {/each}
  </ul>
  <p>Total: {total().toFixed(2)}</p>
  <button onclick={cart.clear}>Empty the cart</button>
{/if}
```

`count` and `total` are functions rather than exported `$derived` values: a module can't export a `$derived` directly, and a function called from a template or an effect is tracked all the same. In SvelteKit, set the cart only in the browser: a module-level state is shared by every request on the server (see [SvelteKit](/docs/sveltekit#module-level-state-on-the-server)).

## The store API, with $filters

The same smart state, used as a Svelte store: `$filters` to read, `$filters = …` to write, and `derived` from `svelte/store` for a computed value.

```ts title=src/lib/filters.ts
import { derived } from 'svelte/store'
import { smartState } from '@smart-state/svelte'

export type Filters = { query: string; tags: string[]; sort: 'recent' | 'popular' }

export const filters = smartState<Filters>(
  { query: '', tags: [], sort: 'recent' },
  { persist: true, storageKey: 'filters', storageType: 'session', syncTabs: 'broadcast' },
)

export const active = derived(filters, ($f) => ($f.query ? 1 : 0) + $f.tags.length)
```

```svelte title=src/lib/FilterBar.svelte
<script lang="ts">
  import { active, filters } from './filters'
</script>

<input
  placeholder="Search"
  value={$filters.query}
  oninput={(e) => ($filters = { ...$filters, query: e.currentTarget.value })}
/>

<select
  value={$filters.sort}
  onchange={(e) => ($filters = { ...$filters, sort: e.currentTarget.value as 'recent' | 'popular' })}
>
  <option value="recent">Most recent</option>
  <option value="popular">Most popular</option>
</select>

{#if $active > 0}
  <button onclick={filters.reset}>Clear {$active} filters</button>
{/if}
```

`storageType: 'session'` keeps the filters for the session: they survive a reload and go when the tab closes. `'broadcast'` keeps every open tab on the same filters. `$filters` and `filters.current` are the same value, so other components can use whichever style they prefer.

## Typed keys

Declare the keys once, and the by-key functions and `readSmartCookie` know every type without a generic.

```ts title=src/app.d.ts
import type { Item } from '$lib/cart.svelte.js'

declare global {
  namespace App {}
}

declare module '@smart-state/svelte' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    cart: Item[]
    session: { token: string } | null
  }
}

export {}
```

```ts title=src/lib/session.ts
import { clearSmartState, getSmartState, smartState, subscribeSmartState } from '@smart-state/svelte'

export const session = smartState<{ token: string } | null>(null, {
  persist: true,
  storageKey: 'session',
  ttl: 30 * 60_000,
  syncTabs: true,
})

export function authHeader(): Record<string, string> {
  const token = getSmartState('session')?.token // { token: string } | null | undefined
  return token ? { authorization: `Bearer ${token}` } : {}
}

export function logout() {
  clearSmartState('session')
  clearSmartState('cart')
}

export function onCartChange(run: (count: number) => void) {
  return subscribeSmartState('cart', (items) => run(items.length)) // items: Item[]
}
```

Reading `'theme'` as a number, or passing an updater that returns the wrong shape for `'cart'`, now fails to compile. See [typed keys](/docs/typescript#typed-keys) for the one case the registry does not catch.
