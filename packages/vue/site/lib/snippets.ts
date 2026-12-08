// The code the home page shows next to each live demo: the call that powers
// it, as the component in vue/ makes it, and a template in place of the
// render function the site writes (the runtime build of Vue it ships has no
// template compiler). scripts/content.ts highlights them at build time.
export const SNIPPETS = {
  quickstart: {
    lang: "vue",
    code: `
<script setup lang="ts">
import { useState } from 'vue-smart-state'

const [theme, setTheme] = useState('light', {
  persist: true,
  storageKey: 'theme'
})
</script>
`,
  },
  install: { lang: "bash", code: "npm install vue-smart-state" },
  prefs: {
    lang: "vue",
    code: `
<script setup lang="ts">
import { useState } from 'vue-smart-state'

// Preview.vue makes the same call: one key, one
// state, nothing provided or injected between them
const [prefs, setPrefs, { reset }] = useState(
  { hue: 'teal', radius: 18, motion: true },
  {
    persist: true,
    storageKey: 'demo:prefs',
    syncTabs: true,
    mergeDefaults: true // new fields get defaults
  }
)
</script>

<template>
  <button @click="setPrefs({ ...prefs, hue: 'amber' })">
    Amber
  </button>
</template>
`,
  },
  sync: {
    lang: "vue",
    code: `
<script setup lang="ts">
import { useState } from 'vue-smart-state'

const [count, setCount, { reset }] = useState(0, {
  persist: true,
  storageKey: 'demo:count',
  // a BroadcastChannel named vss:demo:count
  syncTabs: 'broadcast'
})
</script>

<template>
  <button @click="setCount((c) => c + 1)">{{ count }}</button>
</template>
`,
  },
  ttl: {
    lang: "vue",
    code: `
<script setup lang="ts">
import { useState } from 'vue-smart-state'

const [code, setCode] = useState<string | null>(null, {
  persist: true,
  storageKey: 'demo:code',
  ttl: 15_000, // gone 15 s after the last write
  syncTabs: true
})

const newCode = () =>
  String(100000 + Math.floor(Math.random() * 900000))
</script>

<template>
  <button @click="setCode(newCode())">Generate a code</button>
</template>
`,
  },
  draft: {
    lang: "vue",
    code: `
<script setup lang="ts">
import { useState } from 'vue-smart-state'

const [draft, , { flush }] = useState('', {
  persist: true,
  storageKey: 'demo:draft',
  writeDebounce: 700 // one write when the typing pauses
})
</script>

<template>
  <!-- draft is a ref: v-model writes it, and the write is debounced -->
  <textarea v-model="draft" />
  <button @click="flush">Save now</button>
</template>
`,
  },
  migrate: {
    lang: "ts",
    code: `
type Name = { first: string; last: string }

const EMPTY: Name = { first: '', last: '' }

const [name, setName] = useState(EMPTY, {
  persist: true,
  storageKey: 'demo:name',
  version: 2,
  // v1 stored one string: split it
  migrate: (old, from) => {
    if (from !== 1 || typeof old !== 'string') {
      return undefined // unknown: start fresh
    }
    const [first = '', ...rest] = old.split(' ')
    return { first, last: rest.join(' ') }
  },
  // and never trust what storage holds
  parse: (v) => {
    const n = v as Name
    if (typeof n?.first !== 'string' ||
        typeof n?.last !== 'string') {
      throw new Error('not a Name')
    }
    return n
  },
  onError: (error, context) => log(context, error)
})
`,
  },
  key: {
    lang: "vue",
    code: `
<script setup lang="ts">
import { useState } from 'vue-smart-state'

// which document is open is remembered too
const [doc, setDoc] = useState('notes', {
  persist: true,
  storageKey: 'demo:doc'
})

// a getter: the key follows doc, and so does the state
const [note] = useState('', {
  persist: true,
  storageKey: () => \`demo:note:\${doc.value}\`,
  writeDebounce: 500
})
</script>

<template>
  <button @click="setDoc('todo')">todo</button>
  <textarea v-model="note" />
</template>
`,
  },
} as const;
