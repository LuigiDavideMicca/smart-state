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
      "createSmartState reads like createSignal and keeps its value: through a reload, across every component on its key, in every open tab. It expires, migrates and validates what it reads, and renders safely in SolidStart.",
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
        say: "It imports only what both versions export. One build, both versions, no JSX to compile.",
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
    "makePersisted from @solid-primitives/storage wraps a signal or a store you already have: for those, it is the better choice. createSmartState makes the signal itself, and adds what you would otherwise write around it: TTL, versioned migrations, schema validation, debounced writes with a flush, state shared by key, and a format every other framework of the family reads.",

  faq: [
    {
      q: "How is it different from makePersisted in @solid-primitives/storage?",
      a: "makePersisted adds persistence to a signal or store you create. createSmartState is the signal, with persistence and more built in: TTL, versioned migrations, Standard Schema validation, debounced writes, state shared by key across components, async storage such as IndexedDB, and cookies the server can read. Use makePersisted for a createStore you already have; use this when you want the rest.",
    },
    {
      q: "Does it work with SolidStart and server rendering?",
      a: "Yes. On the server it returns the initial value and never touches storage or shares state between requests. While hydrating it returns that same value, then switches to the stored one once mounted. For values the server should render, keep them in cookieStorage and read them with readSmartCookie and getRequestEvent.",
    },
    {
      q: "Is it a signal or a store?",
      a: "A signal. The accessor returns the whole value and a set replaces it, compared with Object.is, so objects are updated by creating a new one. To follow one field only, use createSmartSelector, or createMemo over the accessor.",
    },
    {
      q: "Does it work with Solid 2?",
      a: "Yes, and with Solid 1.8 and later. The package imports only what both versions export, so one build serves both.",
    },
    {
      q: "Can I use it outside components?",
      a: "Yes. Create it in a createRoot to get a dispose and an owner for memos next to it, or at the top level of a module, where it lives for the page. The by-key functions (getSmartState, setSmartState, resetSmartState, clearSmartState and subscribeSmartState) reach a key from plain code once a state has used it.",
    },
    {
      q: "How big is it?",
      a: "The size of createSmartState with its engine is at the top of this page, measured at build time. @smart-state/solid/lite is about a third less, for values that only need to persist. The @smart-state/core engine is the only dependency, and solid-js is a peer.",
    },
  ],

  closing: {
    h2: "Give your signals",
    h2em: "a memory.",
    say: "npm install @smart-state/solid, swap createSignal for createSmartState, add a storageKey. The rest is options, when you need them.",
  },

  docsIndex: {
    h1: "The Solid",
    h1em: "guide.",
    lede: "From a first persisted signal to SolidStart with cookies: how createSmartState works with owners, hydration and the rest of Solid, one page per feature.",
  },

  changelog: {
    lede: "@smart-state/solid is new in the family: its first release is 0.5.0, published together with every other package of smart-state. Each release since is listed here, newest first.",
  },
};
