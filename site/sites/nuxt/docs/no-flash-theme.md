---
title: The no-flash theme
description: "The flagship recipe: a theme in a cookie the server reads, so the first paint is already right."
group: Server rendering
order: 30
---

A theme kept in `localStorage` is invisible to the server. The server renders the default, the browser paints it, and once the app has hydrated the stored theme replaces it: a visitor who chose dark sees a flash of light on every load. A cookie travels with the request. Keep the theme in one, and the server renders the right value in the first bytes it sends.

## The recipe

One composable holds the theme. Since every call with the same key shares one state, the page and the toggle can each call it:

```ts title=app/composables/useTheme.ts
export type Theme = 'light' | 'dark'

export const useTheme = () =>
  useSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    storage: useCookieStorage(),
  })
```

```vue title=app/app.vue
<script setup lang="ts">
const [theme] = useTheme()

// rendered on the server too: the class is in the first bytes of the HTML
useHead({ htmlAttrs: { class: theme } })
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
```

```vue title=app/components/ThemeToggle.vue
<script setup lang="ts">
const [theme, setTheme] = useTheme()
</script>

<template>
  <button @click="setTheme(theme === 'dark' ? 'light' : 'dark')">
    {{ theme === 'dark' ? 'Light' : 'Dark' }} mode
  </button>
</template>
```

That is all of it. `useCookieStorage()` is auto-imported, and it is a storage backend the server can read. On a load:

1. **On the server**, it reads the cookies of the incoming request. `useSmartState` reads the stored value during setup, so the HTML is rendered with it: `class="dark"` is on `<html>` before any script runs.
2. **In the payload**, the same value travels to the client, as with Nuxt's own `useState`.
3. **In the browser**, the page hydrates straight into the stored value. There is nothing left to switch after mount, so nothing flashes and nothing mismatches.
4. **On a click**, `setTheme` writes the cookie through `document.cookie`, and the next request carries it.

`useHead` is Nuxt's; the module adds nothing to it. A ref passed to it is read on the server as well as in the browser, which is what puts the class on `<html>` before the first paint.

## Following the system until the visitor chooses

Start from `null` instead of a theme, and let CSS follow `prefers-color-scheme` while there is no choice:

```ts title=app/composables/useTheme.ts
export type Theme = 'light' | 'dark'

export const useTheme = () =>
  useSmartState<Theme | null>(null, {
    persist: true,
    storageKey: 'theme',
    storage: useCookieStorage(),
    // a cookie is input from the visitor's machine: refuse anything else
    parse: (v) => {
      if (v === 'light' || v === 'dark') return v
      throw new Error('not a theme')
    },
    // every open tab repaints at once
    syncTabs: 'broadcast',
  })
```

```vue title=app/app.vue
<script setup lang="ts">
const [theme] = useTheme()

// no attribute at all while the visitor has not chosen
useHead({ htmlAttrs: { 'data-theme': computed(() => theme.value ?? undefined) } })
</script>

<template>
  <NuxtPage />
</template>

<style>
:root { color-scheme: light; /* light tokens */ }
:root[data-theme='dark'] { color-scheme: dark; /* dark tokens */ }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) { color-scheme: dark; /* dark tokens */ }
}
</style>
```

`clear()`, the third element's control, forgets the choice: the cookie is removed and the page follows the system again.

```vue
<script setup lang="ts">
const [, , { clear }] = useTheme()
</script>

<template>
  <button @click="clear()">Use the system setting</button>
</template>
```

## When the server cannot help

- **The plain `cookieStorage()`** is auto-imported too, but the server cannot read it: it is `@smart-state/vue`'s storage over `document.cookie`, which does not exist during SSR. A page using it renders the initial value and switches after hydration. Use it for state only the browser needs.
- **A prerendered page** (`nuxi generate`, or `prerender: true` in route rules) was rendered at build time, when there was no visitor and no cookie. There `useCookieStorage()` is applied after mount, like `localStorage`.
- **A page served from a shared cache** (ISR, `swr` route rules, a CDN) was rendered for someone else. The visitor's cookie is applied after mount there, without a hydration mismatch, but the first paint shows the cached theme. A route whose first paint must be the visitor's own cannot be cached for everyone.

## Keep cookies small

Cookies travel with every request to your server, assets included unless they live on another host. Keep them for small values the server needs to render (a theme, a locale, a layout choice) and leave the rest in `localStorage`. A value over the browser's 4096-byte limit is never sent: the write fails and reaches `onError`, on the server as in the browser. See [useCookieStorage](/docs/cookies#values-that-cannot-be-sent).
