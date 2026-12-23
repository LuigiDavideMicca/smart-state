---
title: Examples
description: "Complete Nuxt recipes: a no-flash theme, a consent banner, a server-set cookie, a form draft, a TTL, migrations, config defaults and typed keys."
h1: Recipes for
h1em: real Nuxt apps.
---

Complete recipes for a Nuxt app, ready to copy. They use the Nuxt 4 layout (`app/` for the app, `server/` and `shared/` beside it); on Nuxt 3 without the `app/` directory, drop that prefix. Every composable here is auto-imported: the only import lines are for packages of your own, such as a schema library.

## No-flash theme

The theme lives in a cookie, so the server renders it into `<html>` and the first paint is already right. One composable owns the key; `app.vue` puts the class on the document, and any component can toggle it.

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
})
```

```ts title=app/composables/useTheme.ts
export type Theme = 'light' | 'dark'

export const useTheme = () =>
  useSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    storage: useCookieStorage({ days: 365 }),
    // a cookie is input from the visitor's machine
    parse: (v) => {
      if (v === 'light' || v === 'dark') return v
      throw new Error('not a theme')
    },
    syncTabs: 'broadcast', // other open tabs repaint too
  })
```

```vue title=app/app.vue
<script setup lang="ts">
const [theme] = useTheme()

// rendered on the server: <html class="dark"> before any script runs
useHead({ htmlAttrs: { class: theme } })
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<style>
:root { color-scheme: light; --bg: #fff; --fg: #111; }
:root.dark { color-scheme: dark; --bg: #111; --fg: #eee; }
body { background: var(--bg); color: var(--fg); }
</style>
```

```vue title=app/components/ThemeToggle.vue
<script setup lang="ts">
const [theme, setTheme] = useTheme()
</script>

<template>
  <button
    type="button"
    :aria-pressed="theme === 'dark'"
    @click="setTheme((t) => (t === 'dark' ? 'light' : 'dark'))"
  >
    Dark mode
  </button>
</template>
```

The guide explains each step, and how to follow the system setting until the visitor chooses: [The no-flash theme](/docs/no-flash-theme).

## Consent banner

A banner that has been answered should not appear for a frame and vanish. With the answer in a cookie, the server knows it: a visitor who already chose gets HTML without the banner, and the analytics script is in the head only when they agreed.

```ts title=app/composables/useConsent.ts
export type Consent = 'all' | 'essential' | null

export const useConsent = () =>
  useSmartState<Consent>(null, {
    persist: true,
    storageKey: 'consent',
    storage: useCookieStorage({ days: 180, sameSite: 'lax' }),
    version: 1, // bump it when the policy changes, and everyone is asked again
    parse: (v) => {
      if (v === 'all' || v === 'essential' || v === null) return v
      throw new Error('not a consent value')
    },
    syncTabs: 'broadcast', // answer in one tab, the banner closes in all
  })
```

```vue title=app/components/ConsentBanner.vue
<script setup lang="ts">
const [consent, setConsent] = useConsent()
</script>

<template>
  <aside v-if="consent === null" class="consent" aria-label="Cookie consent">
    <p>We use one analytics script, and only if you agree.</p>
    <button type="button" @click="setConsent('all')">Accept</button>
    <button type="button" @click="setConsent('essential')">Essential only</button>
  </aside>
</template>
```

```vue title=app/app.vue
<script setup lang="ts">
const [consent] = useConsent()

useHead({
  script: computed(() =>
    consent.value === 'all' ? [{ src: 'https://analytics.example.com/script.js', defer: true }] : [],
  ),
})
</script>

<template>
  <NuxtPage />
  <ConsentBanner />
</template>
```

A "Change cookie settings" link in the footer needs one line: `const [, , { clear }] = useConsent()`, then `clear()` removes the cookie and brings the banner back. When the policy changes, bump `version` to `2`: with no `migrate`, every stored answer is dropped and everyone is asked again.

## A cookie set by the server

The server can decide a value on the first request and keep it in the browser, with nothing for the browser to work out. Here a visitor is put in an A/B bucket once; the page is rendered for that bucket, and the `Set-Cookie` on the response makes every later request carry it.

```ts title=app/composables/useBucket.ts
export type Bucket = 'a' | 'b'

export const useBucket = () => {
  const [bucket, setBucket] = useSmartState<Bucket | null>(null, {
    persist: true,
    storageKey: 'bucket',
    storage: useCookieStorage({ days: 90 }),
  })

  // first visit: no cookie in the request. Pick one; the response carries
  // Set-Cookie: bucket=%22a%22; Max-Age=7776000; Path=/; …
  if (import.meta.server && bucket.value === null) {
    setBucket(Math.random() < 0.5 ? 'a' : 'b')
  }

  return bucket
}
```

```ts title=app/plugins/bucket.ts
// once per request, before any page renders
export default defineNuxtPlugin(() => {
  useBucket()
})
```

```vue title=app/pages/index.vue
<script setup lang="ts">
const bucket = useBucket()
</script>

<template>
  <h1 v-if="bucket === 'b'">State that remembers, from the first byte.</h1>
  <h1 v-else>Persistent state for Nuxt.</h1>
</template>
```

The value the server set also travels in the payload, so the page hydrates into the same bucket. A second request carries the cookie: `bucket.value` is no longer `null`, and nothing is written again. What else the server does with writes: [Writing on the server](/docs/server-writes).

## Form draft

A long form should survive a reload, a closed tab and a crash. The draft lives in `localStorage` and is written once typing pauses. The server cannot see it, so the page renders the empty form and the draft fills in right after mount, without a hydration mismatch.

```vue title=app/pages/contact.vue
<script setup lang="ts">
const [draft, , { clear }] = useSmartState(
  { name: '', email: '', message: '' },
  {
    persist: true,
    storageKey: 'contact-draft',
    writeDebounce: 500, // one write when typing pauses, not one per key
    deepWatch: true, // v-model edits the object in place
    mergeDefaults: true, // a draft saved before a field existed gets it empty
  },
)

const sent = ref(false)

async function send() {
  await $fetch('/api/contact', { method: 'POST', body: draft.value })
  clear() // the stored draft is removed, the form goes back to empty
  sent.value = true
}
</script>

<template>
  <p v-if="sent">Thanks, we will be in touch.</p>
  <form v-else @submit.prevent="send">
    <input v-model="draft.name" autocomplete="name" placeholder="Name" />
    <input v-model="draft.email" type="email" autocomplete="email" placeholder="Email" />
    <textarea v-model="draft.message" rows="6" placeholder="Message" />
    <button type="submit">Send</button>
  </form>
</template>
```

A pending write is flushed when the page is hidden or closed and when the component unmounts, so the last keystrokes are kept. For a draft that should not outlive the tab, add `storageType: 'session'`. A draft per record takes the id in its key, `` `draft:${id}` ``, in a component that receives the id as a prop.

## A value with a TTL

An announcement the visitor dismissed should stay away for a day, then come back. `ttl` counts from the last write, the cookie lets the server leave the banner out of the HTML, and when the day is over the banner returns in every open tab without a reload.

```vue title=app/components/Announcement.vue
<script setup lang="ts">
const DAY = 24 * 60 * 60 * 1000

const [dismissed, setDismissed] = useSmartState(false, {
  persist: true,
  storageKey: 'announcement:winter-sale',
  storage: useCookieStorage({ days: 1 }),
  ttl: DAY, // back to false after a day, on the server and in every tab
})
</script>

<template>
  <div v-if="!dismissed" class="announcement" role="status">
    Winter sale: 20% off every plan until January.
    <button type="button" aria-label="Dismiss" @click="setDismissed(true)">×</button>
  </div>
</template>
```

`days` tells the browser when to drop the cookie; `ttl` is what smart-state checks on every read, server included, so it is exact to the millisecond. A new announcement gets a new key, and everyone sees it.

## Versioned settings with a schema

Settings change shape as an app grows. Version 1 stored `{ compact: boolean }`; version 2 stores a density and a page size. `migrate` upgrades what visitors already have, and the schema checks every value, upgraded or not, before the app sees it.

```ts title=app/composables/useSettings.ts
import { z } from 'zod'

const Settings = z.object({
  density: z.enum(['comfortable', 'compact']),
  perPage: z.number().int().min(10).max(100),
})
export type Settings = z.infer<typeof Settings>

export const useSettings = () =>
  useSmartState<Settings>({ density: 'comfortable', perPage: 20 }, {
    persist: true,
    storageKey: 'settings',
    storage: useCookieStorage(), // the server renders the right density
    version: 2,
    migrate: (old, from) => {
      if (from === 1) {
        const v1 = old as { compact?: boolean }
        return { density: v1.compact ? 'compact' : 'comfortable', perPage: 20 }
      }
      return undefined // older than 1, or unversioned: start from the defaults
    },
    schema: Settings, // checks migrated values, other tabs and the payload too
    onError: (error, context) => console.info(`[settings] ${context}`, error),
  })
```

```vue title=app/components/SettingsForm.vue
<script setup lang="ts">
const [settings, setSettings, { reset }] = useSettings()
const densities = ['comfortable', 'compact'] as const
</script>

<template>
  <fieldset>
    <legend>Density</legend>
    <label v-for="d in densities" :key="d">
      <input
        type="radio"
        :checked="settings.density === d"
        @change="setSettings((s) => ({ ...s, density: d }))"
      />
      {{ d }}
    </label>
  </fieldset>
  <button type="button" @click="reset()">Restore defaults</button>
</template>
```

A visitor whose cookie still holds version 1 is migrated on the server, during the very request that carries it, and the page renders version 2. A cookie edited into nonsense is rejected by the schema and reported to `onError`; the defaults render instead. More in [Validation and migrations](/docs/validation-and-migrations).

## App-wide defaults and environment overrides

When most states share their options, set them once. Every call starts from `defaults`, every `useCookieStorage()` from `cookie`, and a call's own options win. Since the options live in the public runtime config, an environment variable changes them per deploy.

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: {
    defaults: {
      persist: true, // only for calls with a storageKey
      syncTabs: 'broadcast',
      writeDebounce: 200,
    },
    cookie: {
      days: 180,
      sameSite: 'lax',
      secure: false, // on in production, through the environment
    },
  },
})
```

```bash
# in the production environment only
NUXT_PUBLIC_SMART_STATE_COOKIE_SECURE=true
NUXT_PUBLIC_SMART_STATE_DEFAULTS_WRITE_DEBOUNCE=400
```

```vue title=app/components/Panel.vue
<script setup lang="ts">
// persisted, synced and debounced, from the defaults
const [open, setOpen] = useSmartState(true, { storageKey: 'sidebar' })
// in memory only: no storageKey, so the default persist does not apply
const [hovered] = useSmartState(false)
// a cookie with the defaults above, but for one week
const [tip] = useSmartState(true, { storageKey: 'sidebar-tip', storage: useCookieStorage({ days: 7 }) })
</script>
```

A variable can only change a key that `nuxt.config` sets, so set every key you may want to override, even to its default. The details: [Module options](/docs/module-options).

## Typed keys

Write each key and its type once, in the family's registry, and let a small composable read both from there. The same registry types `readSmartCookie` in your server routes. `@smart-state/core` comes with the module; add it to your `package.json` so a strict package manager lets you import it.

```ts title=shared/types/smart-state.d.ts
import '@smart-state/core'

declare module '@smart-state/core' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    sidebar: { open: boolean; width: number }
  }
}
```

```ts title=app/composables/useKeyed.ts
import type { SmartStateRegistry } from '@smart-state/core'

type Key = keyof SmartStateRegistry & string

/** A cookie-backed state whose key and type come from the registry. */
export function useKeyed<K extends Key>(
  key: K,
  initial: SmartStateRegistry[K],
  options: Omit<UseSmartStateOptions<SmartStateRegistry[K]>, 'storageKey'> = {},
) {
  return useSmartState<SmartStateRegistry[K]>(initial, {
    persist: true,
    storage: useCookieStorage(),
    ...options,
    storageKey: key,
  })
}
```

```vue title=app/components/Sidebar.vue
<script setup lang="ts">
const [sidebar, setSidebar] = useKeyed('sidebar', { open: true, width: 280 })
// useKeyed('sidebar', true)   -> type error: not { open, width }
// useKeyed('sidbar', …)       -> type error: no such key
</script>
```

```ts title=server/api/theme.get.ts
import { readSmartCookie } from '@smart-state/core'

export default defineEventHandler((event) => {
  // typed by the registry: 'light' | 'dark' | undefined
  // on Nitro 3: event.req.headers.get('cookie')
  return { theme: readSmartCookie(getRequestHeader(event, 'cookie'), 'theme') ?? 'light' }
})
```

More on types, inferred and annotated: [TypeScript](/docs/typescript).
