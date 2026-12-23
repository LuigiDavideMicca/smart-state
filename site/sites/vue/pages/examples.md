---
title: Examples
description: "Complete Vue examples of @smart-state/vue: a Vite app, Nuxt and plain SSR, form drafts, a key per record, TTL, migrations, the Options API, typed keys."
h1: Examples to
h1em: paste.
---

Complete files you can paste into a project, from a client-rendered Vite app to your own SSR server. Each one imports from `@smart-state/vue`; the [guide](/docs) explains every option they use.

## Vite and Vue

A client-rendered app made with `npm create vue@latest` or Vite's Vue template. Nothing to register: import `useState` where you need it. The theme is shared by key between two components and follows every tab.

```bash
npm install @smart-state/vue
```

```ts title=src/composables/useTheme.ts
import { useState } from '@smart-state/vue'

export type Theme = 'light' | 'dark'

// every component calling this shares one value, kept across reloads and tabs
export const useTheme = () =>
  useState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true
  })
```

```vue title=src/components/ThemeToggle.vue
<script setup lang="ts">
import { useTheme } from '../composables/useTheme'

const [theme, setTheme] = useTheme()
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">
    Switch to {{ theme === 'light' ? 'dark' : 'light' }}
  </button>
</template>
```

```vue title=src/App.vue
<script setup lang="ts">
import { watchEffect } from 'vue'
import ThemeToggle from './components/ThemeToggle.vue'
import { useTheme } from './composables/useTheme'

const [theme] = useTheme()
watchEffect(() => (document.documentElement.dataset.theme = theme.value))
</script>

<template>
  <header>
    <h1>My app</h1>
    <ThemeToggle />
  </header>
</template>
```

```ts title=src/main.ts
import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')
```

In a client-rendered app the stored value is read during setup, so the first render already shows it.

## Nuxt

In Nuxt, use the module, [`@smart-state/nuxt`](https://nuxt-smart-state.luigimicca.com): it auto-imports `useSmartState`, and its `useCookieStorage()` lets the server render the stored value with no flash and no mismatch. It runs `@smart-state/vue` underneath, so the options on this site are the same there.

```bash
npm install @smart-state/nuxt
```

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt']
})
```

```vue title=app/components/ThemeToggle.vue
<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage() // read on the server from the request
})
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">{{ theme }}</button>
</template>
```

App-wide defaults, environment variables and the payload transfer are on [the Nuxt site](https://nuxt-smart-state.luigimicca.com).

## Plain Vue SSR

Your own server with `vue/server-renderer`. Two kinds of state: a theme in a cookie, which the server reads from the request and renders right; and a sidebar in `localStorage`, which the server cannot see, read right after mount with `hydrate: 'mounted'` so hydration matches. Building and serving the two bundles is up to your setup (Vite's SSR guide covers it); the files below are the ones smart-state touches.

```ts title=src/app.ts
import { createSSRApp } from 'vue'
import App from './App.vue'

// one app per request on the server, one in the browser
export function createApp(cookie: string) {
  const app = createSSRApp(App)
  app.provide('cookie', cookie)
  return app
}
```

```vue title=src/App.vue
<script setup lang="ts">
import { inject } from 'vue'
import { cookieStorage, readSmartCookie, useState } from '@smart-state/vue'

type Theme = 'light' | 'dark'

// the request's Cookie header on the server, document.cookie in the browser
const cookie = inject<string>('cookie', '')

const [theme, setTheme] = useState<Theme>(readSmartCookie<Theme>(cookie, 'theme') ?? 'light', {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage()
})

const [sidebar, setSidebar] = useState(true, {
  persist: true,
  storageKey: 'sidebar',
  hydrate: 'mounted' // the server renders true; the stored value follows at mount
})
</script>

<template>
  <div :data-theme="theme">
    <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">{{ theme }}</button>
    <button @click="setSidebar(!sidebar)">{{ sidebar ? 'Hide' : 'Show' }} the sidebar</button>
    <aside v-if="sidebar">…</aside>
  </div>
</template>
```

```ts title=src/server.ts
import express from 'express'
import { renderToString } from 'vue/server-renderer'
import { createApp } from './app'

const server = express()
server.use('/assets', express.static('dist/client/assets'))

// the cookies travel with the request: hand them to the app
server.get('/', async (req, res) => {
  const html = await renderToString(createApp(req.headers.cookie ?? ''))
  res.send(`<!doctype html>
<html>
  <body>
    <div id="app">${html}</div>
    <script type="module" src="/assets/entry-client.js"></script>
  </body>
</html>`)
})

server.listen(3000)
```

```ts title=src/entry-client.ts
import { createApp } from './app'

createApp(document.cookie).mount('#app')
```

Both states are created inside `setup()`, so each request gets its own. A state created at module level would be shared by every request the server handles.

## A form draft

A long form that survives a closed tab. `v-model` edits the object in place, so `deepWatch` persists it; `writeDebounce` writes once the typing pauses, and the pending write is flushed if the page is hidden or closed first.

```vue title=src/components/PostForm.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [post, , { flush, clear }] = useState(
  { title: '', body: '', tags: [] as string[] },
  {
    persist: true,
    storageKey: 'draft:new-post',
    writeDebounce: 400,
    deepWatch: true
  }
)

async function publish() {
  flush() // storage holds the final text, in case the request fails
  await fetch('/api/posts', { method: 'POST', body: JSON.stringify(post.value) })
  clear() // published: the draft goes, in this tab and in storage
}
</script>

<template>
  <form @submit.prevent="publish">
    <input v-model="post.title" placeholder="Title" />
    <textarea v-model="post.body" rows="12" />
    <button>Publish</button>
  </form>
</template>
```

## A key per record

One component, one draft per record: the storage key is a getter over the prop. Switching records flushes the pending write to the record being left, then reads the next one. No `:key`, no remount.

```vue title=src/components/NoteEditor.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const props = defineProps<{ noteId: string }>()

const [text, , { clear }] = useState('', {
  persist: true,
  storageKey: () => `note:${props.noteId}`,
  writeDebounce: 300,
  syncTabs: 'broadcast'
})
</script>

<template>
  <textarea v-model="text" />
  <button @click="clear">Discard the draft of {{ noteId }}</button>
</template>
```

```vue title=src/pages/NotePage.vue
<script setup lang="ts">
import { useRoute } from 'vue-router'
import NoteEditor from '../components/NoteEditor.vue'

const route = useRoute()
</script>

<template>
  <NoteEditor :note-id="String(route.params.id)" />
</template>
```

## A value that expires

A banner dismissed for a week, and a resend button locked for 30 seconds. At the deadline the ref goes back to its initial value on its own, in every open tab, and the entry leaves storage.

```vue title=src/components/Announcement.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [dismissed, setDismissed] = useState(false, {
  persist: true,
  storageKey: 'announcement:dismissed',
  ttl: 7 * 24 * 60 * 60 * 1000, // a week
  syncTabs: true
})
</script>

<template>
  <div v-if="!dismissed" class="banner">
    Version 2 is out.
    <button @click="setDismissed(true)">Dismiss</button>
  </div>
</template>
```

```vue title=src/components/ResendCode.vue
<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [locked, setLocked] = useState(false, {
  persist: true,
  storageKey: 'otp:resend-locked',
  ttl: 30_000, // a reload does not unlock it early
  syncTabs: 'broadcast'
})

async function resend() {
  await fetch('/api/otp/resend', { method: 'POST' })
  setLocked(true)
}
</script>

<template>
  <button :disabled="locked" @click="resend">
    {{ locked ? 'Code sent. Try again in a moment.' : 'Resend the code' }}
  </button>
</template>
```

## A versioned, validated shape

Version 1 stored `{ theme }`. Version 2 adds `density`. Old data is migrated once and written back; anything that fails the schema, edited by hand or corrupted, falls back to the defaults and is reported to `onError`.

```ts title=src/composables/useSettings.ts
import { z } from 'zod'
import { useState } from '@smart-state/vue'

const Settings = z.object({
  theme: z.enum(['light', 'dark']),
  density: z.enum(['comfortable', 'compact'])
})
export type Settings = z.infer<typeof Settings>

export const useSettings = () =>
  useState<Settings>({ theme: 'light', density: 'comfortable' }, {
    persist: true,
    storageKey: 'settings',
    version: 2,
    migrate: (value, fromVersion) => {
      if (fromVersion === 1) return { ...(value as { theme: Settings['theme'] }), density: 'comfortable' }
      return undefined // anything older: start fresh
    },
    schema: Settings, // runs after migrate, so it only sees version 2
    deepWatch: true,
    onError: (error, context) => console.warn(`settings ${context}:`, error)
  })
```

```vue title=src/components/SettingsPanel.vue
<script setup lang="ts">
import { useSettings } from '../composables/useSettings'

const [settings, , { reset }] = useSettings()
</script>

<template>
  <select v-model="settings.theme">
    <option value="light">Light</option>
    <option value="dark">Dark</option>
  </select>
  <select v-model="settings.density">
    <option value="comfortable">Comfortable</option>
    <option value="compact">Compact</option>
  </select>
  <button @click="reset">Restore defaults</button>
</template>
```

## The Options API

Install the plugin once, then call `this.$useSmartState` in `data()`. The state belongs to the component, as it would in `setup()`.

```ts title=src/main.ts
import { createApp } from 'vue'
import { SmartStatePlugin } from '@smart-state/vue'
import App from './App.vue'

createApp(App).use(SmartStatePlugin).mount('#app')
```

```vue title=src/components/Cart.vue
<script lang="ts">
import { defineComponent } from 'vue'

interface Item { id: string; qty: number }

export default defineComponent({
  data() {
    const [items, setItems, { clear }] = this.$useSmartState<Item[]>([], {
      persist: true,
      storageKey: 'cart',
      syncTabs: true
    })
    return { items, setItems, clear }
  },
  computed: {
    count(): number {
      return this.items.reduce((n, item) => n + item.qty, 0)
    }
  },
  methods: {
    add(id: string) {
      this.setItems((list) => [...list, { id, qty: 1 }])
    }
  }
})
</script>

<template>
  <button @click="add('sku-1')">Add</button>
  <p>{{ count }} items <button @click="clear">Empty the cart</button></p>
</template>
```

## Typed keys

Declare each key's type once. `readSmartCookie` then needs no type parameter, and a small composable ties `useState` to the same declarations, so a key and its value cannot disagree.

```ts title=src/smart-state.d.ts
import '@smart-state/vue'

declare module '@smart-state/vue' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
    locale: 'en' | 'it' | 'de'
  }
}
```

```ts title=src/composables/useKey.ts
import { useState, type SmartStateRegistry, type UseStateOptions } from '@smart-state/vue'

type Key = keyof SmartStateRegistry & string

export function useKey<K extends Key>(
  key: K,
  initial: SmartStateRegistry[K],
  options: Omit<UseStateOptions<SmartStateRegistry[K]>, 'persist' | 'storageKey'> = {}
) {
  return useState<SmartStateRegistry[K]>(initial, { ...options, persist: true, storageKey: key })
}
```

```vue title=src/components/LocalePicker.vue
<script setup lang="ts">
import { useKey } from '../composables/useKey'

const [locale] = useKey('locale', 'en', { syncTabs: true }) // Ref<'en' | 'it' | 'de'>
// useKey('locale', 'fr') does not compile
</script>

<template>
  <select v-model="locale">
    <option value="en">English</option>
    <option value="it">Italiano</option>
    <option value="de">Deutsch</option>
  </select>
</template>
```

```ts title=src/server/theme.ts
import { readSmartCookie } from '@smart-state/vue'

export const themeOf = (cookieHeader: string | undefined) =>
  readSmartCookie(cookieHeader, 'theme') ?? 'light' // 'light' | 'dark'
```
