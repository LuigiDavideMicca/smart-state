import type { SiteCopy } from "@/lib/copy";

export const copy: SiteCopy = {
  title: "@smart-state/svelte: persistent runes state for Svelte 5",
  description:
    "smartState() for Svelte 5: a reactive .current that persists, syncs across tabs, expires, migrates and validates. A Svelte store too. SSR-safe, about 4 kB.",
  tagline: "Runes that remember: persistent, shared, expiring state for Svelte 5 and SvelteKit.",

  hero: {
    h1: "Runes that",
    h1em: "remember.",
    lede:
      "smartState() gives you a .current that you read and assign like any rune. It survives a reload, can follow every tab, expires on time and upgrades old data. It is a Svelte store too, so $theme works. About 4 kB, plain JavaScript, nothing for your compiler to do.",
    code: {
      file: "Theme.svelte",
      lang: "svelte",
      source: `<script lang="ts">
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
    },
  },

  why: {
    h2: "The state you already write,",
    h2em: "with a memory.",
    sub: "No provider, no context, no store file to wire. One call, the options you need, and the API Svelte 5 already speaks.",
    cards: [
      {
        title: "Runes style",
        say: "Read .current in a template, a $derived or an $effect and it is tracked; assign it and every reader updates. The same shape as MediaQuery and fromStore.",
        code: "theme.current = 'dark'",
      },
      {
        title: "A store, too",
        say: "subscribe, set and update follow the store contract: $theme works, derived() and get() work, and Svelte 4 style code takes it as a Writable.",
        code: "$theme",
      },
      {
        title: "SvelteKit-safe",
        say: "On the server it renders the initial value and never touches storage. Put it in a cookie, read it in a server load, and the page arrives already right.",
        code: "readSmartCookie",
      },
      {
        title: "Nothing to compile",
        say: "Built on createSubscriber from svelte/reactivity, with no rune in its source: plain ESM that works in .svelte, .svelte.ts and plain .ts files alike.",
        code: "svelte/reactivity",
      },
    ],
  },

  demos: {
    h2: "Three components. Reload, or open a second tab.",
    sub: "Each demo below is a Svelte 5 component running @smart-state/svelte in your browser, next to the lines that do the work.",
    prefs: {
      title: "It survives a reload.",
      say: "Pick a colour, type your name, reload: both are still there. The input assigns .current on every keystroke, and storage is written once, when the typing pauses for 400 ms.",
    },
    tabs: {
      title: "Every tab, one number.",
      say: "Open this page in another tab and press +1 in either. n.current++ is the whole handler: the new value crosses over a BroadcastChannel and every tab's template updates.",
    },
    otp: {
      title: "A code that lets go on time.",
      say: "A six-digit code with a 15-second ttl. The ring counts down to the deadline written into storage; at zero .current goes back to null, in this tab and every other, without a reload.",
    },
  },

  features: {
    h2: "Everything a remembered value needs.",
    sub: "Each one is an option or a method, and each one has a page in the guide.",
    items: [
      { tag: "persist", title: "Persistence", say: "localStorage, sessionStorage, a cookie or your own backend. Read on first use, written on change.", href: "/docs/persistence" },
      { tag: ".current", title: "Runes style", say: "Read it in a template, $derived or $effect and it is tracked. Assign it, increment it, bind:value to it.", href: "/docs/runes" },
      { tag: "$store", title: "A Svelte store", say: "The store contract, so $theme, derived() and get() work, and libraries that take a Writable accept it.", href: "/docs/stores" },
      { tag: "storageKey", title: "Shared by key", say: "Every smartState on a key is one value: two components, a module, an island in another framework.", href: "/docs/persistence#shared-by-key" },
      { tag: "syncTabs", title: "Cross-tab sync", say: "Over the storage event or a BroadcastChannel, sessionStorage and cookies included.", href: "/docs/cross-tab-sync" },
      { tag: "ttl", title: "Expiry", say: "A sliding deadline on writes. Open tabs go back to the initial value on time; stale entries are deleted.", href: "/docs/ttl" },
      { tag: "version · migrate", title: "Migrations", say: "Upgrade what older releases stored, once. A value from a newer release is left alone.", href: "/docs/validation-and-migrations#versions-and-migrations" },
      { tag: "schema", title: "Validation", say: "Zod, Valibot, ArkType or a parse function. Bad data in storage falls back to the initial value.", href: "/docs/validation-and-migrations#standard-schema" },
      { tag: "writeDebounce", title: "Debounced writes", say: "bind:value updates on every keystroke; storage is written once the typing pauses, and never loses the last one.", href: "/docs/debounce-and-flush" },
      { tag: "readSmartCookie", title: "SvelteKit, first byte", say: "Read the cookie in +layout.server.ts and render the stored value on the server: no flash.", href: "/docs/sveltekit#the-cookie-recipe" },
      { tag: "getSmartState", title: "By key, anywhere", say: "Get, set, reset, clear and subscribe from an API client, a logout handler, code with no component.", href: "/docs/by-key" },
      { tag: "SmartStateRegistry", title: "Typed keys", say: "Declare your keys once, and every keyed read, write and cookie is typed.", href: "/docs/typescript#typed-keys" },
    ],
  },

  ssr: {
    eyebrow: "SvelteKit",
    h2: "The stored value,",
    h2em: "from the first byte.",
    say: "On the server a smartState renders its initial value and never touches storage, so SvelteKit pages are safe by default. To render what the user stored, keep it in cookieStorage(), read the request's Cookie header with readSmartCookie in a server load, and start the state from data in +layout.svelte. Server and browser render the same thing: no flash, no mismatch.",
    code: {
      file: "src/routes/+layout.server.ts",
      lang: "ts",
      source: `import { readSmartCookie } from '@smart-state/svelte'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = ({ request }) => ({
  // the same decoding as the browser: ttl, version, migrate, schema
  theme:
    readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ??
    'light',
})

// +layout.svelte:
//   const theme = smartState(() => data.theme, {
//     persist: true,
//     storageKey: 'theme',
//     storage: cookieStorage(),
//   })`,
    },
    cta: "The SvelteKit guide",
    href: "/docs/sveltekit",
  },

  fair:
    "runed's PersistedState is a fine small primitive, and you may already have runed installed. For a value that never expires, never changes shape and is never rendered by the server, it is all you need; svelte-persisted-store is the same for store-first code. smartState is for the values that outgrow them: it adds a ttl, versioned migrations, schema validation, debounced writes and a cookie the server reads, and it writes the same bytes as the React, Vue and Solid packages.",

  faq: [
    {
      q: "How is it different from runed's PersistedState?",
      a: "Both give you a .current backed by storage and synced across tabs. smartState adds a ttl, versioned migrations, Standard Schema validation, debounced writes, cookie storage the server can read, by-key access from outside components, and the Svelte store contract on the same object.",
    },
    {
      q: "Does it work with SvelteKit and SSR?",
      a: "Yes. On the server it renders the initial value and never touches storage, so nothing breaks and no window check is needed. In the browser it reads storage at once. For values the server must render, such as a theme, use cookieStorage() and read the cookie in a server load with readSmartCookie.",
    },
    {
      q: "Can I use it in a .svelte.ts module, outside components?",
      a: "Yes. smartState has no rune in its source, so it works in .svelte, .svelte.ts and plain .ts files. Export one from a module and import it anywhere, or call smartState with the same key in each component: either way they share one value.",
    },
    {
      q: "Does $store syntax still work?",
      a: "Yes. The object smartState returns is a Svelte store: subscribe, set and update follow the contract, so $theme reads and $theme = 'dark' writes, and derived() and get() from svelte/store accept it.",
    },
    {
      q: "Can I mutate .current in place?",
      a: "No: .current is not a deep proxy. Assign a new value, like prefs.current = { ...prefs.current, name }, and the change is persisted and every reader updates. bind:value works directly on a .current that holds a string or a number.",
    },
    {
      q: "Which Svelte version does it need?",
      a: "Svelte 5.7 or later, for createSubscriber from svelte/reactivity. It ships as plain JavaScript with types, so there is nothing to configure in Vite or svelte.config.js.",
    },
  ],

  closing: {
    h2: "Give your runes",
    h2em: "a memory.",
    say: "npm install @smart-state/svelte, call smartState with a storageKey, and the value is still there tomorrow, in every tab.",
  },

  docs: [
    { slug: "getting-started", group: "Start", title: "Getting started", description: "Install @smart-state/svelte, write a first smartState, and make it survive a reload." },
    { slug: "runes", group: "Start", title: "Runes and .current", description: "How .current is tracked in templates, $derived and $effect, how to assign and bind it, and how long a state lives." },
    { slug: "persistence", group: "Start", title: "Persistence and storage", description: "Storage keys, localStorage and sessionStorage, custom backends, serializers and state shared by key across components." },
    { slug: "ttl", group: "Guides", title: "TTL and expiry", description: "Values that expire on their own, in every open tab and in storage, counted from the last write." },
    { slug: "validation-and-migrations", group: "Guides", title: "Validation and migrations", description: "Standard Schema validation, versioned migrations and defaults for new fields: treat storage as untrusted input." },
    { slug: "sveltekit", group: "Guides", title: "SvelteKit and SSR", description: "What smartState does on the server, how hydration goes, and a cookie read in a server load so the page renders the stored value." },
    { slug: "cross-tab-sync", group: "Guides", title: "Cross-tab sync", description: "Keep a smartState the same in every tab, over the storage event or a BroadcastChannel." },
    { slug: "debounce-and-flush", group: "Guides", title: "Debounce and flush", description: "Bind an input to .current and write storage once the typing pauses, without losing the last keystroke." },
    { slug: "stores", group: "Guides", title: "A Svelte store, too", description: "The store contract on every smartState: $store syntax, derived(), get() and Svelte 4 style code." },
    { slug: "by-key", group: "Guides", title: "By key, outside components", description: "Read, write, reset, clear and listen to a keyed state from any module, and what happens to a key's memory." },
    { slug: "typescript", group: "Reference", title: "TypeScript and typed keys", description: "Inference, options that make impossible states fail to compile, store types and typed keys via SmartStateRegistry." },
    { slug: "api", group: "Reference", title: "API reference", description: "Everything @smart-state/svelte exports: smartState, SmartState, every option, the by-key functions, cookies and types." },
  ],
  docsIndex: {
    h1: "The guide to",
    h1em: "smartState.",
    lede: "From a first .current to a SvelteKit page that renders the stored value from the first byte. Every page is written for Svelte 5, and every option works the same in the rest of the family.",
  },

  examples: {
    title: "Examples: @smart-state/svelte in Svelte 5 and SvelteKit",
    description: "Complete, copy-pasteable smartState examples: Vite, SvelteKit with a cookie, form drafts, ttl, migrations, shared modules, stores and typed keys.",
    h1: "Examples you can",
    h1em: "paste.",
  },

  changelog: {
    lede: "Every release of @smart-state/svelte. The package's first release is 0.5.0, published together with the rest of the smart-state family: one engine, one format, one version number.",
  },
};
