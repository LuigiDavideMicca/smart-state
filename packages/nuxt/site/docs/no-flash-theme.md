A theme kept in `localStorage` is invisible to the server. The server renders the default, the browser paints it, and once JavaScript has run, the stored theme replaces it: a visitor who chose dark sees a flash of light on every load. Cookies travel with the request. Keep the theme in one, and the server renders the right value on the first paint.

## The recipe

```vue
<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage()
})

// the class on <html> is rendered on the server too
useHead({ htmlAttrs: { class: theme } })
</script>

<template>
  <button @click="setTheme(theme === 'dark' ? 'light' : 'dark')">
    Toggle theme
  </button>
</template>
```

That is all of it. `useCookieStorage()` is auto-imported, and it is a storage adapter the server can read:

1. **On the server**, it reads the cookies of the incoming request. `useSmartState` reads the stored value during setup, so the HTML is rendered with it: `class="dark"` is in the first bytes the browser receives.
2. **In the payload**, the same value travels to the client, as with Nuxt's own `useState`.
3. **In the browser**, the page hydrates straight into the stored value. There is nothing to switch after mount, so nothing flashes and nothing mismatches.
4. **On a click**, `setTheme` writes the cookie through `document.cookie`, and the next request carries it.

`useHead` is Nuxt's; the module adds nothing to it. A ref passed to it is read on the server as well as in the browser, which is what puts the class on `<html>` before the first paint.

## Following the system until the visitor chooses

Start from `null` instead of a theme, and let CSS follow `prefers-color-scheme` while there is no choice:

```vue
<script setup lang="ts">
type Theme = 'light' | 'dark'

const [theme, setTheme, { clear }] = useSmartState<Theme | null>(null, {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage(),
  // a cookie is input from the visitor's machine: refuse anything else
  parse: (v) => {
    if (v === 'light' || v === 'dark') return v
    throw new Error('not a theme')
  },
  // every open tab repaints at once
  syncTabs: 'broadcast'
})

useHead({ htmlAttrs: { 'data-theme': computed(() => theme.value ?? undefined) } })
</script>
```

```css
:root { color-scheme: light; /* light tokens */ }
:root[data-theme='dark'] { color-scheme: dark; /* dark tokens */ }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) { color-scheme: dark; /* dark tokens */ }
}
```

`clear()` forgets the choice: the cookie is removed and the page follows the system again.

## See it on this site

This site does the same thing, and you can watch it: the card at the top of the [home page](/#no-flash) shows what the server read from your request before it rendered, and its buttons change the cookie and reload.

The site is not a Nuxt app. It is built with borgo, a React framework, so the parts differ but the bytes are the same:

- the toggle writes the cookie with `smart-state`, the React sibling of vue-smart-state, which writes the same name, the same encoding and the same envelope;
- the server reads it in a loader with vue-smart-state's `readSmartCookie`, as a plain Vue SSR app would; inside Nuxt, `useCookieStorage()` does that read for you;
- the theme is written into the first element of the body, and the CSS keys off it.

So the cookie this site sets for you, `{"__vss":1,"value":"\"dark\"","v":1}`, is exactly what the recipe above writes with `version: 1`, and a Nuxt app on the same host would read it.

## When the server cannot help

- **The plain `cookieStorage()`** is auto-imported too, but the server cannot read it: it is vue-smart-state's storage adapter over `document.cookie`, which does not exist during SSR. A page using it renders the initial value and switches after hydration. Use it for client-only state.
- **A prerendered page** (`nuxi generate`) was rendered at build time, when there was no visitor and no cookie. There `useCookieStorage()` is applied after mount, like `localStorage`.
- **A page served from a shared cache** (ISR, route rules with `swr`, a CDN) was rendered for someone else. Keep per-visitor cookie state out of cached routes, or pass `hydrate: 'mounted'` to that call. This site renders every page per request for that reason.

## Keep cookies small

Cookies travel with every request to your server. Keep them for small values the server needs to render — a theme, a locale, a layout choice — and leave the rest in `localStorage`. A value over the browser's 4096-byte limit is not sent: the write fails and reaches `onError`, on the server as in the browser. See [useCookieStorage](/docs/cookies).
