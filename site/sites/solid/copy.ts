import type { SiteCopy } from "@/lib/copy";

export const copy: SiteCopy = {
  title: "@smart-state/solid: persistent Solid signals, SSR-safe",
  description:
    "createSmartState: a Solid signal that persists, is shared by key across components and tabs, expires, migrates and validates. SSR-safe. Solid 1.8+ and 2.",
  tagline: "A Solid signal that remembers.",

  hero: {
    h1: "A Solid signal that",
    h1em: "remembers.",
    lede:
      "createSmartState reads like createSignal and keeps its value: through a reload, across every component on its key, in every open tab. It expires, migrates and validates what it reads, renders safely in SolidStart, and weighs about 4 kB with its engine.",
    code: {
      file: "Theme.tsx",
      lang: "tsx",
      source: `import { createSmartState } from '@smart-state/solid'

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
    },
  },

  why: {
    h2: "Your signal,",
    h2em: "with a memory.",
    sub: "Nothing new to learn: an accessor, a setter, and the owner you already have. What changes is what the signal knows how to do.",
    cards: [
      {
        title: "Reads like createSignal",
        say: "An accessor you call in JSX, effects and memos, and a setter that takes a value or an updater. A third element brings reset, clear and flush.",
        code: "const [theme, setTheme] = createSmartState(…)",
      },
      {
        title: "Follows its owner",
        say: "Created in a component or a createRoot, it stops listening with onCleanup. When the last user of a key goes, a pending write is flushed and the key is freed.",
        code: "onCleanup",
      },
      {
        title: "Hydrates without a mismatch",
        say: "The server renders the initial value, hydration claims the same markup, and the stored value takes over once mounted. Client-only renders read storage at once.",
        code: "SolidStart",
      },
      {
        title: "Solid 1.8 and Solid 2",
        say: "The APIs that moved between them are looked up at runtime, not imported by name. One build, both versions, no JSX to compile.",
        code: "solid-js >=1.8",
      },
    ],
  },

  demos: {
    h2: "Three signals that remember. Reload to check.",
    sub: "Each demo below runs @smart-state/solid in your browser, next to the lines that set it up. Reload, open a second tab, wait: the state keeps up.",
    prefs: {
      title: "A colour and a name, kept.",
      say: "Pick a colour, type your name, reload. The signal updates on every keystroke, so the card follows as you type; storage is written once, 400 ms after the typing stops.",
    },
    tabs: {
      title: "One counter, every tab.",
      say: "Open this page in a second tab and press +1 in either. The write goes out over a BroadcastChannel, and the other tab's accessor returns the new number at once.",
    },
    otp: {
      title: "A code that lets go on time.",
      say: "A six-digit code with a 15-second ttl. The ring counts down to the deadline stored with the value; at zero the accessor returns null again, in this tab and every other.",
    },
  },

  features: {
    h2: "Everything a persisted signal ends up needing",
    sub: "Each is an option on the same call, documented for Solid.",
    items: [
      {
        tag: "persist",
        title: "Persistence",
        say: "localStorage, sessionStorage, a cookie or a backend of your own. Read when the key's store is created, written on every change.",
        href: "/docs/persistence",
      },
      {
        tag: "storageKey",
        title: "Shared by key",
        say: "Every createSmartState on a key is one store. Two components that share no props stay in step, with no context provider.",
        href: "/docs/persistence#shared-by-key",
      },
      {
        tag: "onCleanup",
        title: "Owners and cleanup",
        say: "The subscription ends with its component or root. Keys nobody uses are freed, so per-document keys don't pile up.",
        href: "/docs/signals-and-owners#owners-and-cleanup",
      },
      {
        tag: "syncTabs",
        title: "Cross-tab sync",
        say: "Over the storage event or a BroadcastChannel, sessionStorage and custom backends included.",
        href: "/docs/cross-tab-sync",
      },
      {
        tag: "ttl",
        title: "TTL",
        say: "A sliding expiry, counted from the last write. Open tabs go back to the initial value on time; stale entries are removed.",
        href: "/docs/ttl",
      },
      {
        tag: "version · migrate",
        title: "Versioned migrations",
        say: "Upgrade what older releases stored, once. A value written by a newer release is left alone for it.",
        href: "/docs/validation-and-migrations#versions-and-migrations",
      },
      {
        tag: "schema",
        title: "Standard Schema",
        say: "Zod, Valibot, ArkType or a parse function. Invalid stored data falls back to the initial value.",
        href: "/docs/validation-and-migrations#standard-schema",
      },
      {
        tag: "writeDebounce",
        title: "Debounced writes",
        say: "The signal updates on every keystroke; storage is written once the typing pauses, and flushed on page hide and on cleanup.",
        href: "/docs/debounce-and-flush",
      },
      {
        tag: "cookieStorage",
        title: "No-flash SolidStart",
        say: "Keep the value in a cookie, read it with readSmartCookie on the server, and the first byte of HTML has it.",
        href: "/docs/solidstart#the-stored-value-from-the-first-byte",
      },
      {
        tag: "setSmartState",
        title: "By key, from anywhere",
        say: "Get, set, reset, clear and subscribe from an API client, a router guard or a logout handler.",
        href: "/docs/by-key",
      },
      {
        tag: "SmartStateRegistry",
        title: "Typed keys",
        say: "Declare your keys once, and every by-key call and cookie read knows its type.",
        href: "/docs/typescript#typed-keys",
      },
      {
        tag: "{\"__vss\":1}",
        title: "One format",
        say: "The bytes React, Vue and Svelte write too. A Solid island reads what the React shell stored.",
        href: "/docs/persistence#what-is-stored",
      },
    ],
  },

  ssr: {
    eyebrow: "SolidStart",
    h2: "Stored in the browser.",
    h2em: "Rendered from the first byte.",
    say: "On the server, createSmartState renders the initial value and touches nothing. Make that initial value the cookie, read from the request with getRequestEvent, and the server sends the user's own theme; the browser reads the same cookie, so hydration has nothing to fix.",
    code: {
      file: "src/components/ThemeToggle.tsx",
      lang: "tsx",
      source: `import { getRequestEvent, isServer } from 'solid-js/web'
import { cookieStorage, createSmartState, readSmartCookie } from '@smart-state/solid'

type Theme = 'light' | 'dark'

export function ThemeToggle() {
  // the request's cookies on the server, document.cookie in the browser
  const cookies = isServer ? getRequestEvent()?.request.headers.get('cookie') : document.cookie
  const [theme, setTheme] = createSmartState<Theme>(readSmartCookie<Theme>(cookies, 'theme') ?? 'light', {
    persist: true,
    storageKey: 'theme',
    storage: cookieStorage({ days: 365 }),
  })
  return <button onClick={() => setTheme(theme() === 'dark' ? 'light' : 'dark')}>{theme()}</button>
}`,
    },
    cta: "SolidStart, SSR and cookies",
    href: "/docs/solidstart",
  },

  fair:
    "makePersisted from @solid-primitives/storage wraps a signal or a store you already have, and takes async storage such as IndexedDB: for those, it is the better choice. createSmartState makes the signal itself, and adds what you would otherwise write around it: TTL, versioned migrations, schema validation, debounced writes with a flush, state shared by key, and a format every other framework of the family reads.",

  faq: [
    {
      q: "How is it different from makePersisted in @solid-primitives/storage?",
      a: "makePersisted adds persistence to a signal or store you create, and supports async storage. createSmartState is the signal, with persistence and more built in: TTL, versioned migrations, Standard Schema validation, debounced writes, state shared by key across components, and cookies the server can read. Use makePersisted for async backends or a createStore; use this when you want the rest.",
    },
    {
      q: "Does it work with SolidStart and server rendering?",
      a: "Yes. On the server it returns the initial value and never touches storage or shares state between requests. While hydrating it returns that same value, then switches to the stored one once mounted. For values the server should render, keep them in cookieStorage and read them with readSmartCookie and getRequestEvent.",
    },
    {
      q: "Is it a signal or a store?",
      a: "A signal. The accessor returns the whole value and a set replaces it, compared with Object.is, so objects are updated by creating a new one. For a fine-grained read of one field, derive it with createMemo.",
    },
    {
      q: "Does it work with Solid 2?",
      a: "Yes, and with Solid 1.8 and later. The few APIs that moved between versions (onMount, now onSettled, and the hydration flag) are looked up at runtime, so one build serves both.",
    },
    {
      q: "Can I use it outside components?",
      a: "Yes. Create it in a createRoot to get a dispose and an owner for memos next to it, or at the top level of a module, where it lives for the page. The by-key functions (getSmartState, setSmartState, resetSmartState, clearSmartState and subscribeSmartState) reach a key from plain code once a state has used it.",
    },
    {
      q: "How big is it?",
      a: "About 4 kB min+gzip, with the @smart-state/core engine included. It has no other dependency, and solid-js is a peer.",
    },
  ],

  closing: {
    h2: "Give your signals",
    h2em: "a memory.",
    say: "npm install @smart-state/solid, swap createSignal for createSmartState, add a storageKey. The rest is options, when you need them.",
  },

  docs: [
    {
      slug: "getting-started",
      group: "Start",
      title: "Getting started",
      description: "Install @smart-state/solid, write a first createSmartState, and make a Solid signal remember across reloads, components and tabs.",
    },
    {
      slug: "signals-and-owners",
      group: "Start",
      title: "Signals, owners and cleanup",
      description: "How createSmartState fits Solid: an accessor like createSignal, slices with createMemo, owners, onCleanup, createRoot and freed keys.",
    },
    {
      slug: "persistence",
      group: "Start",
      title: "Persistence and storage",
      description: "Storage keys, localStorage and sessionStorage, custom backends, serializers, errors, and one value shared by key across components.",
    },
    {
      slug: "ttl",
      group: "Guides",
      title: "TTL and expiry",
      description: "Solid signals that expire on their own, counted from the last write: on time in every open tab, and removed from storage.",
    },
    {
      slug: "validation-and-migrations",
      group: "Guides",
      title: "Validation and migrations",
      description: "Validate stored values with Standard Schema or a parse function, upgrade old shapes with version and migrate, and fill new fields.",
    },
    {
      slug: "solidstart",
      group: "Guides",
      title: "SolidStart, SSR and cookies",
      description: "Server rendering and hydration without mismatches, and cookies read with getRequestEvent so the server renders the stored value.",
    },
    {
      slug: "cross-tab-sync",
      group: "Guides",
      title: "Cross-tab sync",
      description: "Keep a Solid signal the same in every tab, over the storage event or a BroadcastChannel, sessionStorage included.",
    },
    {
      slug: "debounce-and-flush",
      group: "Guides",
      title: "Debounce and flush",
      description: "Update the signal on every keystroke, write storage once the typing pauses, and never lose the last value.",
    },
    {
      slug: "by-key",
      group: "Guides",
      title: "By key, outside components",
      description: "getSmartState, setSmartState, resetSmartState, clearSmartState and subscribeSmartState, stores in createRoot, and a key's memory.",
    },
    {
      slug: "typescript",
      group: "Reference",
      title: "TypeScript and typed keys",
      description: "Inference, options that don't compile when they make no sense, typed keys with SmartStateRegistry, and every exported type.",
    },
    {
      slug: "api",
      group: "Reference",
      title: "API reference",
      description: "Everything @smart-state/solid exports: createSmartState, every option, the controls, the by-key functions, the cookie helpers and the types.",
    },
  ],

  docsIndex: {
    h1: "The Solid",
    h1em: "guide.",
    lede: "From a first persisted signal to SolidStart with cookies: how createSmartState works with owners, hydration and the rest of Solid, one page per feature.",
  },

  examples: {
    title: "Examples",
    description: "Complete Solid examples to copy: a Vite app, SolidStart rendered from a cookie, a form draft, a ttl, a migration, a store in createRoot, typed keys.",
    h1: "Solid,",
    h1em: "by example.",
  },

  changelog: {
    lede: "@smart-state/solid is new in the family: its first release is 0.5.0, published together with every other package of smart-state. Each release since is listed here, newest first.",
  },
};
