// The code the home page shows: the Nuxt lines that do what each demo does.
// The demos themselves run on this site, which is not a Nuxt app; each
// sample says what a Nuxt app would write. scripts/content.ts highlights
// them at build time.
export const SNIPPETS = {
  quickstart: {
    lang: "vue",
    code: `
<script setup lang="ts">
// auto-imported: no import line
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage() // the server reads it too
})
</script>
`,
  },
  config: {
    lang: "ts",
    code: `
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-smart-state']
})
`,
  },
  install: { lang: "bash", code: "npm install nuxt-smart-state" },
  theme: {
    lang: "vue",
    code: `
<script setup lang="ts">
type Theme = 'light' | 'dark'

const [theme, setTheme] = useSmartState<Theme | null>(null, {
  persist: true,
  storageKey: 'theme',
  // the server reads it from the request
  storage: useCookieStorage(),
  version: 1,
  parse: (v) => {
    if (v === 'light' || v === 'dark') return v
    throw new Error('not a theme')
  },
  syncTabs: 'broadcast'
})

// null: no choice yet, and the CSS follows the system
const dataTheme = computed(() => theme.value ?? undefined)
useHead({ htmlAttrs: { 'data-theme': dataTheme } })

const toggle = () =>
  setTheme(theme.value === 'dark' ? 'light' : 'dark')
</script>

<template>
  <button @click="toggle">Toggle theme</button>
</template>
`,
  },
  sync: {
    lang: "vue",
    code: `
<script setup lang="ts">
const [count, setCount, { reset }] = useSmartState(0, {
  persist: true,
  storageKey: 'demo:count',
  // a BroadcastChannel named vss:demo:count
  syncTabs: 'broadcast'
})
</script>

<template>
  <button @click="setCount((c) => c - 1)">−</button>
  <output>{{ count }}</output>
  <button @click="setCount((c) => c + 1)">+</button>
  <button @click="reset()">reset()</button>
</template>
`,
  },
  ttl: {
    lang: "vue",
    code: `
<script setup lang="ts">
const [code, setCode, { clear }] = useSmartState<string | null>(null, {
  persist: true,
  storageKey: 'demo:code',
  ttl: 15_000, // gone 15 s after the last write
  syncTabs: true
})

const newCode = () =>
  setCode(String(100000 + Math.floor(Math.random() * 900000)))
</script>
`,
  },
} as const;
