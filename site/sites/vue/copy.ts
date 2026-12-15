import type { SiteCopy } from "@/lib/copy";

// The words of vue-smart-state.luigimicca.com: @smart-state/vue, for Vue
// developers. The guide is in docs/, the examples in examples.md, the move
// from vue-smart-state in migrate.md.
export const copy: SiteCopy = {
  title: "@smart-state/vue: persistent, synced state for Vue 3",
  description:
    "useState for Vue 3: a real ref that persists to localStorage or a cookie, syncs across tabs, expires, migrates and validates. About 5.5 kB, engine included.",
  tagline: "A Vue ref that remembers: persisted, synced across tabs, with TTL, migrations and validation.",

  hero: {
    h1: "A ref that",
    h1em: "remembers.",
    lede: "useState returns a real Vue ref, with a setter beside it. Give it a storageKey and it survives reloads, stays in step across components and tabs, expires on time and migrates the shapes your old releases stored. About 5.5 kB, Vue 3.2 and up.",
    code: {
      file: "Theme.vue",
      lang: "vue",
      source: `<script setup lang="ts">
import { useState } from '@smart-state/vue'

const [theme, setTheme] = useState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">
    {{ theme }}
  </button>
</template>`,
    },
  },

  why: {
    h2: "Written for Vue,",
    h2em: "not ported to it.",
    sub: "The tuple comes from React; everything inside it is Vue. The state is a ref your templates, computeds and watchers already understand, and the options speak Vue's language: refs, getters, mount, plugins.",
    cards: [
      {
        title: "A real ref",
        say: "Bind it with v-model, watch it, assign .value. Edit it in place with deepWatch, or keep it a shallowRef. The setter, reset, clear and flush come with it.",
        code: "const [state, setState, { reset }] = useState(…)",
      },
      {
        title: "A key that is reactive",
        say: "Pass a ref, a computed or a getter as the storageKey. When it changes, a pending write lands under the old key and the state reads the new one: a draft per document in one component.",
        code: "storageKey: () => `draft:${props.id}`",
      },
      {
        title: "Hydrate after mount",
        say: "In a server-rendered app, hydrate: 'mounted' renders the initial value on the server and while hydrating, then switches to the stored one. No mismatch warning, no guard in your code.",
        code: "hydrate: 'mounted'",
      },
      {
        title: "Options API too",
        say: "app.use(SmartStatePlugin) puts $useSmartState on every component. Call it in data(), and move components to script setup one at a time.",
        code: "this.$useSmartState(0, { … })",
      },
    ],
  },

  demos: {
    h2: "Don't take our word for it. Reload.",
    sub: "Three small Vue apps running @smart-state/vue in your browser. Each shows what is in your storage right now, beside the few lines that put it there.",
    prefs: {
      title: "It survives a reload.",
      say: "Pick a colour, type your name, reload: both are still there. v-model edits the object in place, deepWatch persists it, and storage is written once the typing pauses for 400 ms.",
    },
    tabs: {
      title: "Every tab, the same number.",
      say: "Open this page in a second tab and press +1 in either. The template does n++ on the ref; the change crosses to the other tab over a BroadcastChannel.",
    },
    otp: {
      title: "Values that let go on time.",
      say: "A six-digit code with a 15-second ttl. The ring counts down to the deadline stored with it. At zero the ref goes back to null in this tab and every other, without a reload, and the entry leaves storage.",
    },
  },

  features: {
    h2: "Everything you end up writing around localStorage, already written.",
    sub: "Each feature is one key of the same options object. Leave them all out, and useState is a plain ref.",
    items: [
      {
        tag: "persist",
        title: "Persistence",
        say: "localStorage, sessionStorage, a cookie or any synchronous backend. Restored on load, written on change.",
        href: "/docs/persistence",
      },
      {
        tag: "storageKey",
        title: "One state per key",
        say: "Every component using a key in a tab holds the same value. No store to define, nothing to provide or inject.",
        href: "/docs/persistence#one-key-one-state-in-a-tab",
      },
      {
        tag: "storageKey: () => …",
        title: "A key that changes",
        say: "A ref, a computed or a getter: state per user, per document or per route, following the key without a remount.",
        href: "/docs/reactive-key",
      },
      {
        tag: "deepWatch",
        title: "In-place edits",
        say: "v-model on a nested field, push on an array: persisted too, including an edit made just before unmount.",
        href: "/docs/persistence#nested-edits-and-deepwatch",
      },
      {
        tag: "syncTabs",
        title: "Cross-tab sync",
        say: "Over the storage event or a BroadcastChannel, sessionStorage and cookies included. What arrives is validated first.",
        href: "/docs/cross-tab-sync",
      },
      {
        tag: "ttl",
        title: "TTL",
        say: "Counted from the last write. Open tabs go back to the initial value on time, and the expired entry leaves storage.",
        href: "/docs/ttl",
      },
      {
        tag: "version · migrate",
        title: "Versioned migrations",
        say: "Upgrade shapes stored by older releases, once. Values left by a newer release are kept for it, untouched.",
        href: "/docs/validation-and-migrations#versioned-migrations",
      },
      {
        tag: "schema",
        title: "Standard Schema",
        say: "Zod 4, Valibot, ArkType or a parse function. Invalid data falls back to the initial value, and onError gets the reason.",
        href: "/docs/validation-and-migrations",
      },
      {
        tag: "writeDebounce",
        title: "Debounced writes",
        say: "One write when the typing pauses, flushed on unmount, when the page is hidden, and with flush().",
        href: "/docs/debounce-and-flush",
      },
      {
        tag: "hydrate: 'mounted'",
        title: "SSR without a mismatch",
        say: "Nothing touches storage on the server, and a server-rendered page hydrates with the value the server rendered.",
        href: "/docs/cookies-and-ssr#hydration",
      },
      {
        tag: "cookieStorage",
        title: "No-flash cookies",
        say: "A cookie the server reads with readSmartCookie: the stored value in the HTML, from the first byte.",
        href: "/docs/cookies-and-ssr#no-flash-read-the-cookie-on-the-server",
      },
      {
        tag: "SmartStatePlugin",
        title: "Options API",
        say: "One app.use(), and this.$useSmartState in components that do not use setup.",
        href: "/docs/options-api",
      },
    ],
  },

  ssr: {
    eyebrow: "Server rendering",
    h2: "Rendered on the server,",
    h2em: "hydrated without a mismatch.",
    say: "On the server nothing touches storage, and nothing needs a typeof window check. Keep a value in a cookie and the server reads it from the request with readSmartCookie, so the HTML already holds it; keep it in localStorage and hydrate: 'mounted' switches to it right after hydration. In Nuxt, @smart-state/nuxt does both for you, payload included.",
    code: {
      file: "App.vue",
      lang: "vue",
      source: `<script setup lang="ts">
import { inject } from 'vue'
import { cookieStorage, readSmartCookie, useState } from '@smart-state/vue'

// the request's Cookie header on the server, document.cookie in the browser
const cookie = inject<string>('cookie', '')

// a cookie: the server renders the stored theme, no flash
const [theme] = useState(readSmartCookie<'light' | 'dark'>(cookie, 'theme') ?? 'light', {
  persist: true,
  storageKey: 'theme',
  storage: cookieStorage(),
})

// localStorage: the stored value follows at mount, no mismatch
const [sidebar] = useState(true, {
  persist: true,
  storageKey: 'sidebar',
  hydrate: 'mounted',
})
</script>`,
    },
    cta: "Read the SSR guide",
    href: "/docs/cookies-and-ssr",
  },

  fair: "VueUse's useStorage is a fine composable, and if it already covers what you store, keep it. If your state lives in Pinia stores, pinia-plugin-persistedstate is the natural pick, and the two coexist with this package. @smart-state/vue is for the values that need more than a write to localStorage: an expiry, a version to migrate from, validation of what comes back, debounced writes, a key that changes, a cookie the server can read. All of it behind one call, typed, in about 5.5 kB.",

  faq: [
    {
      q: "How do I persist a ref to localStorage in Vue 3?",
      a: "Call useState with persist: true and a storageKey: const [theme] = useState('light', { persist: true, storageKey: 'theme' }). theme is a ref like any other, restored on load and written on every change. Add syncTabs: true to keep every open tab in step.",
    },
    {
      q: "How is it different from VueUse's useStorage?",
      a: "Both give you a ref backed by storage. useState adds what useStorage leaves to you: a TTL that expires the value in every open tab, versioned migrations, Standard Schema validation, debounced writes flushed when the page is hidden, a storage key that can be a ref or a getter, and cookie storage the server can read. It is one package of about 5.5 kB rather than part of a larger toolkit.",
    },
    {
      q: "Do I need Pinia to persist state in Vue?",
      a: "No. Components that use the same storageKey share one value in the tab, so most persisted values need no store at all. If you use Pinia, a setup store can hold a useState ref, wrapped in skipHydrate for server-rendered apps; pinia-plugin-persistedstate remains the better fit for persisting whole stores.",
    },
    {
      q: "Does it work with Nuxt and server-side rendering?",
      a: "Yes. On the server nothing touches storage and the state starts from its initial value. For localStorage values, hydrate: 'mounted' avoids a hydration mismatch; for values the server must render, cookieStorage and readSmartCookie put the stored value in the HTML. In Nuxt, the @smart-state/nuxt module wires the cookies, the payload and the auto-imports for you.",
    },
    {
      q: "Can a persisted value expire in Vue?",
      a: "Yes: pass ttl in milliseconds. The expiry is counted from the last write and stored with the value, so every tab knows the same deadline. When it passes, the ref goes back to its initial value in every open tab, without a reload, and the entry is deleted from storage.",
    },
    {
      q: "I use vue-smart-state. Do I have to change anything?",
      a: "Your app keeps working: vue-smart-state 0.5.0 re-exports @smart-state/vue, and the stored data is the same bytes. But the old name is deprecated on npm and stays at 0.5, so 1.0 and every later fix arrive only under the new name: uninstall vue-smart-state, install @smart-state/vue, and change the import.",
    },
  ],

  closing: {
    h2: "Give your refs a",
    h2em: "memory.",
    say: "One composable, one options object, about 5.5 kB. Start with persist and a storageKey, and add the rest when your app asks for it.",
  },

  docs: [
    {
      slug: "getting-started",
      group: "Start",
      title: "Getting started",
      description: "Install @smart-state/vue, write your first useState, make it remember, and share it between components without a store.",
    },
    {
      slug: "persistence",
      group: "Start",
      title: "Persistence and storage",
      description: "Storage keys, localStorage and sessionStorage, custom backends and serializers, deepWatch and shallow, defaults for new fields, reset and clear.",
    },
    {
      slug: "reactive-key",
      group: "Guides",
      title: "A key that changes",
      description: "A storageKey that is a ref, a computed or a getter: state per user, per document or per route, following the key without a remount.",
    },
    {
      slug: "ttl",
      group: "Guides",
      title: "TTL and expiry",
      description: "Values that expire on their own, counted from the last write, in every open tab and in storage.",
    },
    {
      slug: "validation-and-migrations",
      group: "Guides",
      title: "Validation and migrations",
      description: "Standard Schema validation, versioned migrations, and values left by a newer release: treat what storage gives back as untrusted input.",
    },
    {
      slug: "debounce-and-flush",
      group: "Guides",
      title: "Debounce and flush",
      description: "Write storage once the typing pauses, with v-model and deepWatch, and never lose the last keystroke.",
    },
    {
      slug: "cross-tab-sync",
      group: "Guides",
      title: "Cross-tab sync",
      description: "Keep a Vue ref the same in every tab, over the storage event or a BroadcastChannel, with every arriving value validated.",
    },
    {
      slug: "cookies-and-ssr",
      group: "Guides",
      title: "Cookies, SSR and Nuxt",
      description: "Server rendering without a mismatch, hydrate: 'mounted', cookie storage, and readSmartCookie for the stored value from the first byte.",
    },
    {
      slug: "outside-components",
      group: "Guides",
      title: "Outside components",
      description: "useState in a module, a router guard, an API client, an effect scope or a Pinia setup store, and next to other frameworks.",
    },
    {
      slug: "options-api",
      group: "Guides",
      title: "The Options API plugin",
      description: "SmartStatePlugin, and this.$useSmartState in components written with the Options API.",
    },
    {
      slug: "typescript",
      group: "Reference",
      title: "TypeScript",
      description: "Inference, annotating wide values, schemas that must match the state, typed keys and the exported types.",
    },
    {
      slug: "api",
      group: "Reference",
      title: "API reference",
      description: "Every export, every option and every type of @smart-state/vue, the order of a read, and the stored format.",
    },
  ],

  docsIndex: {
    h1: "The",
    h1em: "guide.",
    lede: "From the first useState to server rendering, in reading order. Every page is written for Vue: refs, v-model, script setup, the Options API and Nuxt.",
  },

  examples: {
    title: "Examples",
    description: "Complete Vue examples of @smart-state/vue: a Vite app, Nuxt and plain SSR, form drafts, a key per record, TTL, migrations, the Options API, typed keys.",
    h1: "Examples to",
    h1em: "paste.",
  },

  migrate: {
    title: "Migrating from vue-smart-state",
    description: "vue-smart-state is now @smart-state/vue: same API, same options, same stored data. Two lines to move, and what changed in 0.5.",
    h1: "From vue-smart-state to",
    h1em: "@smart-state/vue.",
  },

  changelog: {
    lede: "Every release of @smart-state/vue, and of vue-smart-state before it, newest first.",
  },
};
