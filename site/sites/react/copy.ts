import type { SiteCopy } from "@/lib/copy";

// The words of react-smart-state.luigimicca.com: the site of @smart-state/react,
// written for React and Next.js developers. The guide is in docs/, the
// examples in examples.md, the move from smart-state in migrate.md.
export const copy: SiteCopy = {
  title: "@smart-state/react: persistent useState, Next.js-safe",
  description:
    "useState that remembers: persisted to localStorage, sessionStorage or a cookie, shared by key, synced across tabs, with TTL, migrations and validation.",
  tagline: "React's useState, grown up.",

  hero: {
    h1: "React's useState,",
    h1em: "grown up.",
    lede: "useSmartState is useState with a memory: persistent, shared by key across components and tabs, with TTL, versioned migrations, schema validation and debounced writes. No provider, no hydration mismatch, and a server entry for Next.js Server Components.",
    code: {
      file: "Theme.tsx",
      lang: "tsx",
      source: `import { useSmartState } from '@smart-state/react'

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
    },
  },

  why: {
    h2: "The hook you already know,",
    h2em: "with the parts you keep rewriting.",
    sub: "Every app ends up with a useLocalStorage hook, then a Context to share it, then a useEffect to dodge the hydration warning, then a try/catch for the day the stored shape changes. This is all of that, tested, in one call.",
    cards: [
      {
        title: "Drop-in useState",
        say: "The same tuple, updater functions and lazy initializer, plus reset, clear and flush. Add persist and a storageKey when you want it to remember; leave them out and it is useState.",
        code: "useSmartState",
      },
      {
        title: "No provider",
        say: "The storageKey is the sharing key. Two components anywhere in the tree read one value, and a write re-renders only the components that use it: nothing above them, no Context churn.",
        code: "storageKey: 'cart'",
      },
      {
        title: "Next.js-safe",
        say: "The server renders the initial value and never shares state between requests; hydration matches, then switches to the stored value. Server Components read cookies from @smart-state/react/server.",
        code: "@smart-state/react/server",
      },
      {
        title: "Built on useSyncExternalStore",
        say: "Consistent under concurrent rendering and StrictMode. useSmartSelector re-renders a component only when its slice of a keyed state changes.",
        code: "useSmartSelector",
      },
    ],
  },

  demos: {
    h2: "Don't take our word for it.",
    sub: "Three components running @smart-state/react in your browser. Each shows what is in your storage right now, and the few lines of the hook that put it there.",
    prefs: {
      title: "It survives a reload.",
      say: "Pick a colour, type your name, reload: both are still there. The name updates on every keystroke like any controlled input, but storage is written once, when the typing pauses for 400 ms.",
    },
    tabs: {
      title: "Every tab, the same number.",
      say: "Open this page in a second tab and press +1 in either. The write crosses over a BroadcastChannel and the other tab re-renders, with no polling and no server.",
    },
    otp: {
      title: "Values that let go on time.",
      say: "A 6-digit code with a 15-second ttl. The ring counts down from the deadline the hook wrote into storage. At zero the state goes back to null, in this tab and every other, without a reload or a timer of yours.",
    },
  },

  features: {
    h2: "Everything you write around localStorage, already written.",
    sub: "Each feature is one key of the same options object, typed so that the wrong combination doesn't compile.",
    items: [
      { tag: "persist", title: "Persistence", say: "localStorage, sessionStorage, a cookie or any sync backend. Read on mount, written on change.", href: "/docs/persistence" },
      { tag: "storageKey", title: "Shared by key", say: "Every component using a key sees the same value at once. No Context, no store to create.", href: "/docs/persistence#shared-by-key" },
      { tag: "syncTabs", title: "Cross-tab sync", say: "Over the storage event or a BroadcastChannel, sessionStorage and cookies included.", href: "/docs/cross-tab-sync" },
      { tag: "ttl", title: "TTL", say: "A sliding expiry on writes. Open tabs reset on time, and stale entries are deleted.", href: "/docs/ttl" },
      { tag: "version · migrate", title: "Versioned migrations", say: "Upgrade what older releases stored, once. A value from a newer release is left alone.", href: "/docs/validation-and-migrations#versions-and-migrations" },
      { tag: "schema", title: "Standard Schema", say: "Zod, Valibot, ArkType or a parse function. Bad data falls back to the initial value, not a crash in render.", href: "/docs/validation-and-migrations#standard-schema" },
      { tag: "writeDebounce", title: "Debounced writes", say: "One write when the typing pauses, flushed on page hide, on unmount and with flush().", href: "/docs/debounce-and-flush" },
      { tag: "cookieStorage", title: "No-flash SSR", say: "Keep the value in a cookie, read it with readSmartCookie, and the server renders it in the first byte.", href: "/docs/cookies-and-ssr#the-no-flash-cookie-recipe" },
      { tag: "/server", title: "Server Components", say: "An entry with no 'use client' and no React: call readSmartCookie from a layout or a page.", href: "/docs/nextjs#two-entries" },
      { tag: "useSmartSelector", title: "Selectors", say: "Re-render only when the slice you read changes. Inline selectors are fine.", href: "/docs/selectors" },
      { tag: "setSmartState", title: "Outside React", say: "Get, set, reset, clear and subscribe by key from an API client, a loader, anywhere.", href: "/docs/outside-react" },
      { tag: "SmartStateRegistry", title: "Typed keys", say: "Declare your keys once: by-key calls, selectors and cookie reads are typed without generics.", href: "/docs/typescript#typed-keys" },
    ],
  },

  ssr: {
    eyebrow: "Next.js App Router",
    h2: "The server reads it.",
    h2em: "The first byte is right.",
    say: "localStorage is invisible to the server, so a persisted theme usually flashes on reload. Keep it in a cookie instead: a Server Component reads it with readSmartCookie from @smart-state/react/server, an entry with no 'use client', and passes it down as the initial value. Server and client render the same thing, so there is no flash and no hydration warning.",
    code: {
      file: "app/layout.tsx",
      lang: "tsx",
      source: `import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { readSmartCookie } from '@smart-state/react/server'
import { ThemeToggle, type Theme } from './theme'

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookie = (await headers()).get('cookie')
  const theme = readSmartCookie<Theme>(cookie, 'theme') ?? 'light'
  return (
    <html lang="en" className={theme}>
      <body>
        {/* a Client Component: useSmartState with storage: cookieStorage() */}
        <ThemeToggle initial={theme} />
        {children}
      </body>
    </html>
  )
}`,
    },
    cta: "The Next.js guide",
    href: "/docs/nextjs",
  },

  fair: "If your app already keeps its state in a Zustand store, its persist middleware is the natural choice: it persists the store you already have, with async storage, partialize and versioned migrations. use-local-storage-state is smaller still, when all you need is a value in localStorage. @smart-state/react is for state that lives in components: one hook per value, with TTL, schema validation, debounced writes and a cookie the server can read, behind the useState API you already write.",

  faq: [
    {
      q: "How do I persist useState to localStorage in React?",
      a: "Replace useState with useSmartState and give it persist: true and a storageKey. The value is read from localStorage on mount, written on every change, and the hook keeps the useState tuple, updater functions included. It is safe in server-rendered apps too: no typeof window check needed.",
    },
    {
      q: "Does it work with the Next.js App Router and Server Components?",
      a: "Yes. The hooks ship with a 'use client' directive, so they live in Client Components, and nothing is shared between requests on the server. A Server Component can read a cookie-backed value with readSmartCookie from @smart-state/react/server, which has no directive, and pass it down so the first render is already right.",
    },
    {
      q: "Why does my persisted value flash or cause a hydration mismatch?",
      a: "The server cannot read localStorage, so a hand-rolled hook either renders a different value than the server did, which is a mismatch, or waits for an effect, which is a flash. useSmartState renders the initial value while hydrating, then switches to the stored one: no mismatch. To remove the flash too, store the value in a cookie and read it on the server.",
    },
    {
      q: "Do I need a Context provider to share state between components?",
      a: "No. Components that use the same storageKey share one store outside the tree, and a write re-renders exactly the components that read the key. Sharing comes with the key, and the key comes with persist: a useSmartState without persist stays local to its component, exactly like useState.",
    },
    {
      q: "How is it different from Zustand's persist or use-local-storage-state?",
      a: "Zustand persists a whole store, with async storage and partialize; use-local-storage-state is a small hook for one localStorage value. @smart-state/react sits between them: a hook per value, shared by key, with TTL, Standard Schema validation, versioned migrations, debounced writes, BroadcastChannel sync cookie storage the server can read, and async storage such as IndexedDB.",
    },
    {
      q: "I use the smart-state package. Do I need to change anything?",
      a: "Your app keeps working: smart-state 0.5.0 re-exports @smart-state/react, and stored data is the same byte for byte. But the name is deprecated on npm and stays at 0.5, so 1.0 and every later fix arrive only under the new name. To move, install @smart-state/react and replace the import paths, smart-state/server included. It is a search and replace.",
    },
  ],

  closing: {
    h2: "Give your state",
    h2em: "a memory.",
    say: "One install, one hook, and the useState calls you choose start remembering. The rest of your components stay as they are.",
  },

  docs: [
    { slug: "getting-started", group: "Start", title: "Getting started", description: "Install @smart-state/react, write a first useSmartState, make it persist and share it between components without a provider." },
    { slug: "persistence", group: "Start", title: "Persistence and storage", description: "Storage keys, localStorage and sessionStorage, custom backends, serializers, errors and state shared by key across components." },
    { slug: "ttl", group: "Guides", title: "TTL and expiry", description: "React state that expires on its own, in every open tab and in storage, counted from the last write." },
    { slug: "validation-and-migrations", group: "Guides", title: "Validation and migrations", description: "Validate stored values with Zod, Valibot or ArkType, upgrade old shapes with versioned migrations, and add defaults for new fields." },
    { slug: "cookies-and-ssr", group: "Guides", title: "Cookies and SSR", description: "Server rendering and hydration without mismatches, and the cookie recipe that renders the stored value from the first byte." },
    { slug: "nextjs", group: "Guides", title: "Next.js", description: "useSmartState in the App Router and Pages Router: Client Components, the /server entry for Server Components, and a theme with no flash." },
    { slug: "cross-tab-sync", group: "Guides", title: "Cross-tab sync", description: "Keep React state the same in every tab, over the storage event or a BroadcastChannel, sessionStorage and cookies included." },
    { slug: "debounce-and-flush", group: "Guides", title: "Debounce and flush", description: "Write storage once the typing pauses, keep inputs controlled, and never lose the last keystroke." },
    { slug: "selectors", group: "Guides", title: "Selectors", description: "useSmartSelector: subscribe to a slice of a keyed state and re-render only when it changes." },
    { slug: "outside-react", group: "Guides", title: "Outside React", description: "Read, write, reset, clear and listen to keyed state from an API client or a loader, and what happens to a key's memory." },
    { slug: "typescript", group: "Reference", title: "TypeScript and typed keys", description: "Inference, options that make impossible states fail to compile, and typed keys via SmartStateRegistry." },
    { slug: "api", group: "Reference", title: "API reference", description: "Every export of @smart-state/react and @smart-state/react/server, every option and every type." },
  ],
  docsIndex: {
    h1: "The guide to",
    h1em: "useSmartState.",
    lede: "From a first persisted state to a Next.js layout that renders it from a cookie. Start at the top, or jump to the feature you need: each page stands on its own.",
  },

  examples: {
    title: "Examples",
    description: "Complete React and Next.js examples: an App Router layout with no flash, a Vite SPA, a form draft, an expiring code, a migrated cart, typed keys.",
    h1: "Copy, paste,",
    h1em: "ship.",
  },

  migrate: {
    title: "Migrating from smart-state",
    description: "Move from smart-state 0.4 to @smart-state/react: the install, the imports that change, typed keys, and why your users' stored data needs nothing.",
    h1: "From smart-state",
    h1em: "to @smart-state/react.",
  },

  changelog: {
    lede: "Every release of @smart-state/react, and of smart-state before it: what changed, what was fixed, and what to do about it, if anything.",
  },
};
