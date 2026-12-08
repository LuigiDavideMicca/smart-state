// The code the site shows, in every framework: each sample once per way of
// using smart-state, and the page shows the reader's. They are the code the
// demos run, reduced to what matters. scripts/content.ts highlights them.
import type { Fw } from "@/widgets/shared";

export type Sample = { file: Record<Fw, string>; code: Record<Fw, string> };
const lang: Record<Fw, string> = { react: "tsx", vue: "vue", nuxt: "vue", solid: "tsx", svelte: "svelte", vanilla: "ts" };
export const langOf = (fw: Fw, file: string) => (file.endsWith(".vue") ? "vue" : file.endsWith(".svelte") ? "svelte" : file.endsWith(".tsx") ? "tsx" : lang[fw] === "vue" ? "ts" : lang[fw]);

export const SAMPLES: Record<"quickstart" | "memory" | "prefs" | "tabs" | "otp", Sample> = {
  quickstart: {
    file: { react: "Theme.tsx", vue: "Theme.vue", nuxt: "app/components/Theme.vue", solid: "Theme.tsx", svelte: "Theme.svelte", vanilla: "theme.ts" },
    code: {
      react: `import { useSmartState } from '@smart-state/react'

type Theme = 'light' | 'dark'

export function Theme() {
  const [theme, setTheme] = useSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })
  return (
    <button
      onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
    >
      {theme}
    </button>
  )
}`,
      vue: `<script setup lang="ts">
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
      nuxt: `<script setup lang="ts">
// auto-imported by the module
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  // a cookie: the server renders the stored theme, no flash
  storage: useCookieStorage(),
})
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">
    {{ theme }}
  </button>
</template>`,
      solid: `import { createSmartState } from '@smart-state/solid'

type Theme = 'light' | 'dark'

export function Theme() {
  const [theme, setTheme] = createSmartState<Theme>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })
  return (
    <button
      onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}
    >
      {theme()}
    </button>
  )
}`,
      svelte: `<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const theme = smartState<'light' | 'dark'>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true,
  })
</script>

<button
  onclick={() => (theme.current = theme.current === 'light' ? 'dark' : 'light')}
>
  {theme.current}
</button>`,
      vanilla: `import { createSmartState } from '@smart-state/core'

const theme = createSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true,
})

const button = document.querySelector('button')!
button.textContent = theme.get()
theme.subscribe((value) => (button.textContent = value))
button.onclick = () => theme.set((t) => (t === 'light' ? 'dark' : 'light'))`,
    },
  },
  memory: {
    file: { react: "Counter.tsx", vue: "Counter.vue", nuxt: "Counter.vue", solid: "Counter.tsx", svelte: "Counter.svelte", vanilla: "counter.ts" },
    code: {
      react: `const [memory, setMemory] = useSmartState({ n: 0 }, {
  persist: true,
  storageKey: 'family:memory',
  syncTabs: 'broadcast',
})`,
      vue: `const [memory, setMemory] = useState({ n: 0 }, {
  persist: true,
  storageKey: 'family:memory',
  syncTabs: 'broadcast',
})`,
      nuxt: `const [memory, setMemory] = useSmartState({ n: 0 }, {
  persist: true,
  storageKey: 'family:memory',
  syncTabs: 'broadcast',
})`,
      solid: `const [memory, setMemory] = createSmartState({ n: 0 }, {
  persist: true,
  storageKey: 'family:memory',
  syncTabs: 'broadcast',
})`,
      svelte: `const memory = smartState({ n: 0 }, {
  persist: true,
  storageKey: 'family:memory',
  syncTabs: 'broadcast',
})`,
      vanilla: `const memory = createSmartState({ n: 0 }, {
  persist: true,
  storageKey: 'family:memory',
  syncTabs: 'broadcast',
})`,
    },
  },
  prefs: {
    file: { react: "Prefs.tsx", vue: "Prefs.vue", nuxt: "Prefs.vue", solid: "Prefs.tsx", svelte: "Prefs.svelte", vanilla: "prefs.ts" },
    code: {
      react: `const [prefs, setPrefs] = useSmartState(
  { accent: 'azure', name: '' },
  {
    persist: true,
    storageKey: 'family:prefs',
    writeDebounce: 400, // write once typing pauses
    version: 1,
    mergeDefaults: true,
  },
)

<input
  value={prefs.name}
  onChange={(e) =>
    setPrefs((p) => ({ ...p, name: e.target.value }))
  }
/>`,
      vue: `<script setup lang="ts">
const [prefs] = useState(
  { accent: 'azure', name: '' },
  {
    persist: true,
    storageKey: 'family:prefs',
    writeDebounce: 400, // write once typing pauses
    version: 1,
    mergeDefaults: true,
    deepWatch: true, // v-model edits it in place
  },
)
</script>

<template>
  <input v-model="prefs.name" />
</template>`,
      nuxt: `<script setup lang="ts">
const [prefs] = useSmartState(
  { accent: 'azure', name: '' },
  {
    persist: true,
    storageKey: 'family:prefs',
    writeDebounce: 400, // write once typing pauses
    version: 1,
    mergeDefaults: true,
    deepWatch: true, // v-model edits it in place
  },
)
</script>

<template>
  <input v-model="prefs.name" />
</template>`,
      solid: `const [prefs, setPrefs] = createSmartState(
  { accent: 'azure', name: '' },
  {
    persist: true,
    storageKey: 'family:prefs',
    writeDebounce: 400, // write once typing pauses
    version: 1,
    mergeDefaults: true,
  },
)

<input
  value={prefs().name}
  onInput={(e) =>
    setPrefs((p) => ({ ...p, name: e.currentTarget.value }))
  }
/>`,
      svelte: `<script lang="ts">
  const prefs = smartState(
    { accent: 'azure', name: '' },
    {
      persist: true,
      storageKey: 'family:prefs',
      writeDebounce: 400, // write once typing pauses
      version: 1,
      mergeDefaults: true,
    },
  )
</script>

<input
  value={prefs.current.name}
  oninput={(e) =>
    (prefs.current = { ...prefs.current, name: e.currentTarget.value })}
/>`,
      vanilla: `const prefs = createSmartState(
  { accent: 'azure', name: '' },
  {
    persist: true,
    storageKey: 'family:prefs',
    writeDebounce: 400, // write once typing pauses
    version: 1,
    mergeDefaults: true,
  },
)

input.oninput = () => prefs.set((p) => ({ ...p, name: input.value }))
prefs.subscribe((p) => (hello.textContent = p.name))`,
    },
  },
  tabs: {
    file: { react: "Counter.tsx", vue: "Counter.vue", nuxt: "Counter.vue", solid: "Counter.tsx", svelte: "Counter.svelte", vanilla: "counter.ts" },
    code: {
      react: `const [n, setN, { reset }] = useSmartState(0, {
  persist: true,
  storageKey: 'family:tabs',
  syncTabs: 'broadcast', // every tab, live
})

<button onClick={() => setN((x) => x + 1)}>+1</button>`,
      vue: `<script setup lang="ts">
const [n, setN, { reset }] = useState(0, {
  persist: true,
  storageKey: 'family:tabs',
  syncTabs: 'broadcast', // every tab, live
})
</script>

<template>
  <button @click="n++">+1</button>
</template>`,
      nuxt: `<script setup lang="ts">
const [n, setN, { reset }] = useSmartState(0, {
  persist: true,
  storageKey: 'family:tabs',
  syncTabs: 'broadcast', // every tab, live
})
</script>

<template>
  <button @click="n++">+1</button>
</template>`,
      solid: `const [n, setN, { reset }] = createSmartState(0, {
  persist: true,
  storageKey: 'family:tabs',
  syncTabs: 'broadcast', // every tab, live
})

<button onClick={() => setN((x) => x + 1)}>+1</button>`,
      svelte: `<script lang="ts">
  const n = smartState(0, {
    persist: true,
    storageKey: 'family:tabs',
    syncTabs: 'broadcast', // every tab, live
  })
</script>

<button onclick={() => n.current++}>+1</button>`,
      vanilla: `const n = createSmartState(0, {
  persist: true,
  storageKey: 'family:tabs',
  syncTabs: 'broadcast', // every tab, live
})

plus.onclick = () => n.set((x) => x + 1)
n.subscribe((value) => (output.textContent = String(value)))`,
    },
  },
  otp: {
    file: { react: "Code.tsx", vue: "Code.vue", nuxt: "Code.vue", solid: "Code.tsx", svelte: "Code.svelte", vanilla: "code.ts" },
    code: {
      react: `type Otp = { code: string } | null

const [otp, setOtp, { clear }] = useSmartState<Otp>(null, {
  persist: true,
  storageKey: 'family:otp',
  ttl: 15_000, // gone in 15 s, everywhere
  syncTabs: 'broadcast',
})`,
      vue: `type Otp = { code: string } | null

const [otp, setOtp, { clear }] = useState<Otp>(null, {
  persist: true,
  storageKey: 'family:otp',
  ttl: 15_000, // gone in 15 s, everywhere
  syncTabs: 'broadcast',
})`,
      nuxt: `type Otp = { code: string } | null

const [otp, setOtp, { clear }] = useSmartState<Otp>(null, {
  persist: true,
  storageKey: 'family:otp',
  ttl: 15_000, // gone in 15 s, everywhere
  syncTabs: 'broadcast',
})`,
      solid: `type Otp = { code: string } | null

const [otp, setOtp, { clear }] = createSmartState<Otp>(null, {
  persist: true,
  storageKey: 'family:otp',
  ttl: 15_000, // gone in 15 s, everywhere
  syncTabs: 'broadcast',
})`,
      svelte: `type Otp = { code: string } | null

const otp = smartState<Otp>(null, {
  persist: true,
  storageKey: 'family:otp',
  ttl: 15_000, // gone in 15 s, everywhere
  syncTabs: 'broadcast',
})`,
      vanilla: `type Otp = { code: string } | null

const otp = createSmartState<Otp>(null, {
  persist: true,
  storageKey: 'family:otp',
  ttl: 15_000, // gone in 15 s, everywhere
  syncTabs: 'broadcast',
})`,
    },
  },
};
