// The words of nuxt-smart-state.luigimicca.com: the Nuxt site of the
// smart-state family, for @smart-state/nuxt. The guide is in docs/, the
// recipes in examples.md, the move from nuxt-smart-state in migrate.md.
import type { SiteCopy } from "@/lib/copy";

export const copy: SiteCopy = {
  title: "@smart-state/nuxt: persistent state for Nuxt, no flash",
  description:
    "A Nuxt module: an auto-imported useSmartState with cookies the server reads, payload transfer, TTL, migrations, validation and cross-tab sync. No flash.",
  tagline: "Nuxt state that remembers, from the first byte: cookies the server reads, the payload, TTL, migrations, cross-tab sync.",

  hero: {
    h1: "Nuxt state that remembers,",
    h1em: "from the first byte.",
    lede: "An auto-imported useSmartState that persists to cookies the server reads from the request, so a stored theme is already right in the HTML. It travels in the payload, syncs across tabs, expires, migrates and validates. Nuxt 3.15+ and 4, Nitro 2 and 3, no configuration.",
    code: {
      file: "app/components/ThemeToggle.vue",
      lang: "vue",
      source: `<script setup lang="ts">
// auto-imported by the module: no import line
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  // a cookie: the server renders the stored theme, no flash
  storage: useCookieStorage(),
})

useHead({ htmlAttrs: { class: theme } })
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">
    {{ theme }}
  </button>
</template>`,
    },
  },

  why: {
    h2: "Everything server rendering asks of",
    h2em: "localStorage, answered.",
    sub: "localStorage is invisible to the server, Nuxt's useState forgets on reload, and useCookie stops at the cookie. The module joins them: one call, persisted where you choose, rendered by the server when it can be.",
    cards: [
      {
        title: "Nothing to import",
        say: "Add the module and write the call. useSmartState, useCookieStorage, cookieStorage and their types are auto-imported, beside Nuxt's own useState, never in place of it.",
        code: "modules: ['@smart-state/nuxt']",
      },
      {
        title: "A cookie the server reads",
        say: "useCookieStorage reads the request's cookies during SSR and answers writes with Set-Cookie. In the browser it is document.cookie. Same bytes on both sides.",
        code: "storage: useCookieStorage()",
      },
      {
        title: "Carried in the payload",
        say: "A value the server computed reaches the client in the Nuxt payload, validated like a stored one. A value the visitor stored still wins over it.",
        code: "payloadKey",
      },
      {
        title: "Hydrates without a mismatch",
        say: "Cookie storage is read during setup, so the page hydrates straight into it. localStorage is applied after mount, with no warning in the console.",
        code: "hydrate",
      },
    ],
  },

  demos: {
    h2: "Don't take our word for it. Open a second tab.",
    sub: "These demos run @smart-state/vue in your browser: the client half of a Nuxt app, since Nuxt's client is Vue and useSmartState hands its options to @smart-state/vue there. In your app, the server half reads cookies and fills the payload as well.",
    prefs: {
      title: "Preferences that stay put",
      say: "Pick a colour and type a name, then reload. The name is written once typing pauses, 400 ms after the last key. In a Nuxt page using localStorage, the server renders the defaults and these arrive right after mount; with useCookieStorage the server renders them.",
    },
    tabs: {
      title: "Every tab, the same number",
      say: "Open this page in a second tab and press +1 in either. The change crosses over a BroadcastChannel, which works with cookie storage too. On the server, syncTabs is ignored: a request has no tabs.",
    },
    otp: {
      title: "A code that lets go on time",
      say: "A 6-digit code with a 15-second ttl. The ring counts down to the deadline written in the stored envelope; at zero the code is gone in this tab and every other, with no reload. On the server, the same envelope is checked on every read.",
    },
  },

  features: {
    h2: "One module, every piece of the round trip.",
    sub: "Each card is one option of the same call, or something the module does for you on the server.",
    items: [
      { tag: "useCookieStorage()", title: "No flash", say: "The stored value is in the HTML the server sends, not swapped in after mount.", href: "/docs/no-flash-theme" },
      { tag: "payloadKey", title: "Payload transfer", say: "A value set during SSR reaches the client in the Nuxt payload, and keeps working there as usual.", href: "/docs/payload-and-hydration#the-payload" },
      { tag: "hydrate", title: "No hydration mismatch", say: "Storage the server could not read is applied after mount, so the first client render matches the HTML.", href: "/docs/payload-and-hydration#hydration" },
      { tag: "Set-Cookie", title: "Server writes", say: "setState during SSR answers with Set-Cookie, in the format the browser writes. No timers, no channels left open.", href: "/docs/server-writes" },
      { tag: "storageKey", title: "One state per key", say: "Every component using a key shares one state, on the server and in the browser, and lets it go when done.", href: "/docs/payload-and-hydration#one-state-per-key" },
      { tag: "smartState", title: "App-wide defaults", say: "Set persist, syncTabs, writeDebounce and cookie options once in nuxt.config; override them per deploy with NUXT_PUBLIC_ variables.", href: "/docs/module-options" },
      { tag: "syncTabs", title: "Cross-tab sync", say: "Through the storage event or a BroadcastChannel, which works with cookie storage too.", href: "/docs/options#tabs" },
      { tag: "ttl", title: "Expiry", say: "Values that expire, counted from the last write, checked on the server and gone in every open tab at once.", href: "/docs/options#time" },
      { tag: "schema · parse", title: "Validation", say: "Standard Schema or a plain guard, on cookies, on stored values, on other tabs and on the payload.", href: "/docs/validation-and-migrations#validate-with-a-schema" },
      { tag: "version · migrate", title: "Versioned migrations", say: "Upgrade shapes stored by older releases, even inside the request that carries the cookie.", href: "/docs/validation-and-migrations#change-the-shape-with-a-version" },
      { tag: "writeDebounce", title: "Debounced writes", say: "One write once typing pauses; flushed when the page is hidden, on unmount, or by flush().", href: "/examples#form-draft" },
      { tag: "Nitro 2 · 3", title: "Both Nitros", say: "h3 v1's Node events and h3 v2's web Request and Headers, with no h3 dependency of its own.", href: "/docs/cookies#on-the-server" },
    ],
  },

  ssr: {
    eyebrow: "The flagship",
    h2: "No flash of the",
    h2em: "wrong theme.",
    say: "One page load, slowed down, for a visitor whose stored theme is dark. Without a cookie, the server cannot see localStorage: it renders the default, the browser paints it, and after mount the stored theme swaps in. That swap is the flash. With useCookieStorage the cookie travels with the request, the server renders the stored theme, and the page hydrates into what is already on screen: nothing left to change. The real moments are milliseconds apart; the flash lasts as long as the network and the device make it.",
    code: {
      file: "app/components/ThemeToggle.vue",
      lang: "vue",
      source: `<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  // read from the request on the server, document.cookie in the browser
  storage: useCookieStorage(),
})

// rendered on the server: <html class="dark"> in the first bytes
useHead({ htmlAttrs: { class: theme } })
</script>

<template>
  <button @click="setTheme(theme === 'dark' ? 'light' : 'dark')">
    Toggle theme
  </button>
</template>`,
    },
    cta: "Read the recipe",
    href: "/docs/no-flash-theme",
  },

  fair: "Nuxt's useState and useCookie are built in and need nothing else. For a value that lives for one request, or a single cookie with no versions and no expiry beyond its maxAge, use them. Reach for useSmartState when the value belongs to the visitor and has to survive: a choice of storage, a TTL checked on every read, migrations, validation, debounced writes and tab sync, with the same SSR guarantees Nuxt gives its own.",

  faq: [
    {
      q: "How do I stop a dark theme from flashing in Nuxt?",
      a: "Keep the theme in a cookie the server can read: pass storage: useCookieStorage() to useSmartState and bind the value to <html> with useHead. The server renders the stored theme into the HTML, and the page hydrates into it with nothing left to switch.",
    },
    {
      q: "Why is it called useSmartState and not useState?",
      a: "Nuxt already auto-imports a useState of its own, for per-request state shared through the payload. The module keeps that one untouched and adds useSmartState beside it, for state that persists, expires, migrates and syncs. Both live in one app without conflict.",
    },
    {
      q: "Can I use localStorage with SSR without a hydration mismatch?",
      a: "Yes. On a server-rendered page, a state in localStorage or sessionStorage shows what the server rendered first and switches to the stored value right after mount, with no mismatch warning. If the first paint depends on the value, use useCookieStorage() so the server renders it.",
    },
    {
      q: "Does it work on Nuxt 4 and Nitro 3?",
      a: "Yes: Nuxt 3.15 and later and Nuxt 4, on Nitro 2 (h3 v1) and Nitro 3 (h3 v2). The module has no h3 dependency of its own; it uses the request event Nuxt hands it.",
    },
    {
      q: "I use nuxt-smart-state. Do I have to change anything?",
      a: "Existing apps keep working: nuxt-smart-state 0.5.0 re-exports @smart-state/nuxt, and stored data is the same byte for byte. But the old name is deprecated on npm and stays at 0.5, so 1.0 and every later fix arrive only under the new name: swap the package and the modules entry.",
    },
    {
      q: "How much does it add to the client bundle?",
      a: "What reaches the browser is @smart-state/vue with its engine, about 5.5 kB min+gzip, and the module's small runtime around it. The server half (request cookies, Set-Cookie) runs only on the server.",
    },
  ],

  closing: {
    h2: "Add one line to",
    h2em: "nuxt.config.",
    say: "Install @smart-state/nuxt, add it to modules, and the next useSmartState you write already knows how to remember, render on the server and stay in step across tabs.",
  },

  docs: [
    { slug: "getting-started", group: "Start", title: "Getting started", description: "Add the module, write your first state, and make it remember, with no import line." },
    { slug: "module-options", group: "Start", title: "Module options", description: "App-wide defaults for useSmartState and useCookieStorage in nuxt.config, and NUXT_PUBLIC_ variables that change them per deploy." },
    { slug: "no-flash-theme", group: "Server rendering", title: "The no-flash theme", description: "The flagship recipe: a theme in a cookie the server reads, so the first paint is already right." },
    { slug: "cookies", group: "Server rendering", title: "useCookieStorage", description: "Cookies the server reads from the request and answers with Set-Cookie, on Nitro 2 and 3, and read in server routes too." },
    { slug: "payload-and-hydration", group: "Server rendering", title: "Payload and hydration", description: "How a value travels from the server to the client, which one wins, and how the page hydrates without a mismatch." },
    { slug: "server-writes", group: "Server rendering", title: "Writing on the server", description: "How setState during SSR becomes a Set-Cookie in the browser's own format, and what the server leaves out." },
    { slug: "validation-and-migrations", group: "Guides", title: "Validation and migrations", description: "Treat cookies and storage as input: Standard Schema or parse, versioned migrations, merged defaults, and the payload." },
    { slug: "options", group: "Reference", title: "Options", description: "Every option of useSmartState: the ones @smart-state/vue gives it, and payloadKey, which the module adds." },
    { slug: "why-the-alias", group: "Reference", title: "Why useSmartState", description: "Nuxt already has a useState. Why the module adds useSmartState beside it, and when to reach for useState, useCookie or this." },
    { slug: "typescript", group: "Reference", title: "TypeScript", description: "Inferred and annotated states, the auto-imported types, typed keys, and the module options type." },
    { slug: "api", group: "Reference", title: "API reference", description: "Every auto-import, every module option and every export of @smart-state/nuxt." },
  ],

  docsIndex: {
    h1: "The guide to",
    h1em: "@smart-state/nuxt.",
    lede: "From the first state to the server's Set-Cookie: how the module renders persistent state on the server, carries it in the payload and hydrates without a flash. Short pages and real code.",
  },

  examples: {
    title: "Examples",
    description: "Complete Nuxt recipes: a no-flash theme, a consent banner, a server-set cookie, a form draft, a TTL, migrations, config defaults and typed keys.",
    h1: "Recipes for",
    h1em: "real Nuxt apps.",
  },

  migrate: {
    title: "Migrating from nuxt-smart-state",
    description: "nuxt-smart-state is now @smart-state/nuxt. Swap the package and the modules entry; auto-imports, options and stored data stay the same.",
    h1: "From nuxt-smart-state to",
    h1em: "@smart-state/nuxt.",
  },

  changelog: {
    lede: "Every release of @smart-state/nuxt, and of nuxt-smart-state before it, as release-please writes it from the commits.",
  },
};
