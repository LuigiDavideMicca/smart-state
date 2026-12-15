import type { Fw } from "@/widgets/shared";

export type Cell = "yes" | "no" | "partial";
export type Compare = { against: string[]; rows: Array<{ what: string; cells: Array<[Cell, string?]> }>; fair: string };

export type Framework = {
  id: Fw;
  name: string;
  pkg: string;
  /** the package's name before 0.5.0, if it had one */
  old?: string;
  install: string;
  api: string;
  peer: string;
  pitch: string;
  lede: string;
  /** what is only true of this framework's binding */
  own: Array<{ title: string; say: string; code?: string }>;
  compare: Compare;
};


export const FRAMEWORKS: Framework[] = [
  {
    id: "react",
    name: "React",
    pkg: "@smart-state/react",
    old: "smart-state",
    install: "npm install @smart-state/react",
    api: "useSmartState",
    peer: "React 18+, Next.js App Router included",
    pitch: "React's useState, grown up.",
    lede: "useSmartState is useState with a memory: persistent, shared by key across components and tabs, with TTL, migrations, validation and debounced writes. No provider. Next.js-safe, with a server entry for Server Components.",
    own: [
      { title: "Drop-in useState", say: "Same tuple, functional updates, lazy initializer. Built on useSyncExternalStore: concurrent-safe, and only the components using a key re-render.", code: "useSmartState" },
      { title: "Selectors", say: "useSmartSelector subscribes to a slice of a keyed state and re-renders only when that slice changes.", code: "useSmartSelector" },
      { title: "Server Components", say: "@smart-state/react/server has no 'use client': read the request cookie with readSmartCookie and render the stored value from the first byte.", code: "@smart-state/react/server" },
      { title: "No hydration mismatch", say: "The server renders the initial value; hydration does too, and switches to the stored one right after. Client-only renders read storage at once.", code: "'use client'" },
    ],
    compare: {
      against: ["zustand + persist", "use-local-storage-state", "a hand-rolled hook"],
      rows: [
        { what: "Shared state, no provider", cells: [["yes"], ["yes", "store API"], ["yes"], ["no", "you write it"]] },
        { what: "TTL / expiry", cells: [["yes"], ["no"], ["no"], ["no", "you write it"]] },
        { what: "Versioned migrations", cells: [["yes"], ["yes"], ["no"], ["no", "you write it"]] },
        { what: "Validation (Standard Schema / parse)", cells: [["yes"], ["no", "bring your own"], ["no"], ["no", "you write it"]] },
        { what: "Debounced writes + flush on page hide", cells: [["yes"], ["no"], ["no"], ["no", "you write it"]] },
        { what: "Cross-tab sync", cells: [["yes", "storage + broadcast"], ["partial", "third-party middleware"], ["yes", "storage event"], ["no", "you write it"]] },
        { what: "Async storage backends", cells: [["yes", "IndexedDB included"], ["yes"], ["no"], ["partial", "you write it"]] },
        { what: "Cookie / SSR no-flash recipe", cells: [["yes", "cookieStorage"], ["partial", "custom storage"], ["no"], ["no", "you write it"]] },
      ],
      fair: "zustand's persist middleware is excellent and small: async storage, partialize, versioned migrate and hydration hooks, on a store you already use. If your state lives in a zustand store, persist it there. smart-state is a drop-in useState with the same features, plus TTL, validation on every read, debounced writes, encryption and a cookie recipe, in one format every framework reads.",
    },
  },
  {
    id: "vue",
    name: "Vue",
    pkg: "@smart-state/vue",
    old: "vue-smart-state",
    install: "npm install @smart-state/vue",
    api: "useState",
    peer: "Vue 3.2+",
    pitch: "A ref that remembers.",
    lede: "useState returns a React-style tuple around a real Vue ref: persistent, synced across components and tabs, with TTL, migrations, validation, debounced writes and a storage key that can itself be reactive.",
    own: [
      { title: "A real ref", say: "Bind it with v-model, mutate it in place with deepWatch, or keep it shallow. The setter and reset/clear/flush come alongside.", code: "[state, setState, controls]" },
      { title: "A reactive storage key", say: "Pass a ref, a computed or a getter: when the key changes, a pending write goes to the old key and the state is read from the new one.", code: "storageKey: () => `draft:${id.value}`" },
      { title: "Hydrate after mount", say: "hydrate: 'mounted' renders the initial value on the server and while hydrating, then switches to the stored one without a mismatch.", code: "hydrate: 'mounted'" },
      { title: "A plugin too", say: "app.use(SmartStatePlugin) puts $useSmartState on every component, for the Options API.", code: "SmartStatePlugin" },
    ],
    compare: {
      against: ["@vueuse/core useStorage", "pinia-plugin-persistedstate"],
      rows: [
        { what: "React-style tuple + functional updater", cells: [["yes"], ["no", "a single ref"], ["no", "a store plugin"]] },
        { what: "TTL / expiry", cells: [["yes"], ["no"], ["no"]] },
        { what: "Versioned migrations", cells: [["yes"], ["no"], ["no"]] },
        { what: "Schema validation (Standard Schema)", cells: [["yes"], ["no"], ["no"]] },
        { what: "Debounced writes", cells: [["yes", "flushed on unmount"], ["partial", "an extra composable"], ["no"]] },
        { what: "Cross-tab sync", cells: [["yes", "storage + broadcast"], ["yes", "storage event"], ["no"]] },
        { what: "Cookie storage / SSR no-flash", cells: [["yes", "cookieStorage"], ["no", "Nuxt's useCookie, separately"], ["yes", "its Nuxt module"]] },
        { what: "Merge stored objects over defaults", cells: [["yes"], ["yes"], ["no", "hydration hooks"]] },
      ],
      fair: "@vueuse/core is a great toolbelt, and pinia-plugin-persistedstate is the natural pick when your state already lives in Pinia stores. The edge here is the combination: TTL, migrations, validation and debounced writes behind one call, tiny and typed.",
    },
  },
  {
    id: "nuxt",
    name: "Nuxt",
    pkg: "@smart-state/nuxt",
    old: "nuxt-smart-state",
    install: "npm install @smart-state/nuxt",
    api: "useSmartState",
    peer: "Nuxt 3.15+ and 4, Nitro 2 and 3",
    pitch: "Persistent state, rendered by the server.",
    lede: "A Nuxt module: useSmartState is auto-imported and SSR-safe, the server reads cookie storage from the request and answers writes with Set-Cookie, and the value travels to the client in the payload. No flash, no mismatch.",
    own: [
      { title: "Auto-imported", say: "useSmartState, useCookieStorage and cookieStorage, with their types: add the module and write the call.", code: "modules: ['@smart-state/nuxt']" },
      { title: "Cookies on both sides", say: "useCookieStorage reads the request's cookies on the server and writes Set-Cookie; on the client it is document.cookie. The server renders the stored value.", code: "storage: useCookieStorage()" },
      { title: "Payload transfer", say: "What the server rendered reaches the client in the Nuxt payload, like Nuxt's own useState: no second read, no flash.", code: "payloadKey" },
      { title: "App-wide defaults", say: "Set persist, ttl, syncTabs or the cookie options once in nuxt.config; NUXT_PUBLIC_SMART_STATE_* overrides them per environment.", code: "smartState: { defaults }" },
    ],
    compare: {
      against: ["Nuxt's useState", "Nuxt's useCookie"],
      rows: [
        { what: "Survives a reload", cells: [["yes"], ["no", "per request"], ["yes", "a cookie"]] },
        { what: "localStorage / sessionStorage", cells: [["yes"], ["no"], ["no"]] },
        { what: "Server renders the stored value", cells: [["yes", "with useCookieStorage"], ["yes"], ["yes"]] },
        { what: "TTL / expiry", cells: [["yes"], ["no"], ["partial", "the cookie's maxAge"]] },
        { what: "Versioned migrations", cells: [["yes"], ["no"], ["no"]] },
        { what: "Schema validation", cells: [["yes"], ["no"], ["no"]] },
        { what: "Debounced writes", cells: [["yes"], ["no"], ["no"]] },
        { what: "Cross-tab sync", cells: [["yes", "storage + broadcast"], ["no"], ["partial", "in recent versions"]] },
      ],
      fair: "Nuxt's own useState and useCookie are built in and need nothing else: for a value that lives one request, or a small cookie with no versions, use them. This module adds persistence anywhere, migrations, validation and debounced writes, with the same SSR guarantees.",
    },
  },
  {
    id: "solid",
    name: "Solid",
    pkg: "@smart-state/solid",
    install: "npm install @smart-state/solid",
    api: "createSmartState",
    peer: "solid-js 1.8+ and 2",
    pitch: "A signal that remembers.",
    lede: "createSmartState returns an accessor, a setter and controls: a Solid signal that persists, is shared by key across components and tabs, and expires, migrates and validates on its own. SSR-safe, Solid 1.8+ and 2.",
    own: [
      { title: "Idiomatic", say: "[accessor, setter, controls], like createSignal. Inside a component or a root, the subscription ends with its owner.", code: "const [theme, setTheme] = createSmartState(…)" },
      { title: "SSR and hydration", say: "The server renders the initial value; while hydrating, the client does too, and switches to the stored one once mounted.", code: "isServer · hydration" },
      { title: "Solid 1 and 2", say: "The APIs that moved between Solid 1.8 and 2 are looked up, not imported by name: one package for both.", code: "solid-js >=1.8" },
      { title: "Shared with every framework", say: "Same store and same key as the React, Svelte and vanilla bindings in one page: a micro-frontend in Solid reads what the shell wrote.", code: "@smart-state/core" },
    ],
    compare: {
      against: ["@solid-primitives/storage makePersisted", "a hand-rolled effect"],
      rows: [
        { what: "Signal API", cells: [["yes"], ["yes", "wraps your signal"], ["yes"]] },
        { what: "TTL / expiry", cells: [["yes"], ["no"], ["no", "you write it"]] },
        { what: "Versioned migrations", cells: [["yes"], ["no"], ["no", "you write it"]] },
        { what: "Schema validation", cells: [["yes"], ["no"], ["no", "you write it"]] },
        { what: "Debounced writes", cells: [["yes"], ["no"], ["no", "you write it"]] },
        { what: "Cross-tab sync", cells: [["yes", "storage + broadcast"], ["yes", "opt-in sync API"], ["no", "you write it"]] },
        { what: "Async storage backends", cells: [["yes", "IndexedDB included"], ["yes"], ["partial", "you write it"]] },
        { what: "Cookie storage the server reads", cells: [["yes"], ["yes"], ["no", "you write it"]] },
      ],
      fair: "makePersisted is flexible: it wraps any signal or store, with many storages and sync options. If you persist an existing signal, use it. This one brings TTL, migrations, validation, debounced writes and encryption, and the same format as every other framework.",
    },
  },
  {
    id: "svelte",
    name: "Svelte",
    pkg: "@smart-state/svelte",
    install: "npm install @smart-state/svelte",
    api: "smartState",
    peer: "Svelte 5.7+",
    pitch: "Runes that remember.",
    lede: "smartState() gives you a reactive .current that persists, is shared by key across components and tabs, expires, migrates and validates. It is a Svelte store too, so $state works, and it ships as plain JavaScript: nothing for your build to compile.",
    own: [
      { title: "Runes style", say: "Read and assign .current, like MediaQuery or fromStore: reading it in a template or an effect subscribes; nothing reading it, nothing listening.", code: "theme.current = 'dark'" },
      { title: "A store, too", say: "subscribe, set and update: $theme works in components, and it plugs into Svelte 4 style code and libraries that take a store.", code: "$theme" },
      { title: "SSR-safe", say: "On the server it renders the initial value and never touches storage, and nothing is shared between requests.", code: "SvelteKit" },
      { title: "Plain JavaScript", say: "Built on createSubscriber from svelte/reactivity: no rune in the source, so nothing for your bundler to compile.", code: "svelte/reactivity" },
    ],
    compare: {
      against: ["runed PersistedState", "svelte-persisted-store"],
      rows: [
        { what: "Runes-style .current", cells: [["yes"], ["yes"], ["no", "a store"]] },
        { what: "Svelte store contract", cells: [["yes"], ["no"], ["yes"]] },
        { what: "TTL / expiry", cells: [["yes"], ["no"], ["no"]] },
        { what: "Versioned migrations", cells: [["yes"], ["no"], ["no"]] },
        { what: "Schema validation", cells: [["yes"], ["no"], ["partial", "hooks before read"]] },
        { what: "Debounced writes", cells: [["yes"], ["no"], ["no"]] },
        { what: "Cross-tab sync", cells: [["yes", "storage + broadcast"], ["yes", "storage event"], ["yes", "storage event"]] },
        { what: "Cookie storage the server reads", cells: [["yes"], ["no"], ["no"]] },
      ],
      fair: "runed's PersistedState is a lovely small primitive, and part of a toolkit you may already use. For a value with no expiry, no versions and no SSR, it is all you need. This one adds TTL, migrations, validation, debounced writes and cookies, in the family's shared format.",
    },
  },
  {
    id: "vanilla",
    name: "Vanilla JS",
    pkg: "@smart-state/core",
    install: "npm install @smart-state/core",
    api: "createSmartState",
    peer: "Any browser, any bundler, the server",
    pitch: "The engine, with no framework at all.",
    lede: "@smart-state/core is what every binding runs on: createSmartState gives get, set, subscribe, reset, clear, flush and destroy; the by-key functions reach any state from anywhere. Zero dependencies, no 'use client', safe on the server.",
    own: [
      { title: "A store in four lines", say: "createSmartState(initial, options) and subscribe. Everything the frameworks get: TTL, migrations, validation, sync, debounce.", code: "createSmartState" },
      { title: "By key, from anywhere", say: "getSmartState, setSmartState, resetSmartState, clearSmartState and subscribeSmartState reach a key from an API client, a router guard, a web worker's host.", code: "setSmartState('theme', 'dark')" },
      { title: "On the server", say: "No window, no problem: a store is a plain value per call, and readSmartCookie reads a request's Cookie header.", code: "readSmartCookie" },
      { title: "The format, documented", say: "A plain value, or {\"__vss\":1,\"value\":…,\"expires\":…,\"v\":…}, and channels vss:<key>: locked by byte-level fixtures.", code: "encodeEnvelope · decodeStored" },
    ],
    compare: {
      against: ["localStorage by hand", "a general state library"],
      rows: [
        { what: "Typed, validated reads", cells: [["yes"], ["no", "JSON.parse and hope"], ["partial"]] },
        { what: "TTL / expiry", cells: [["yes"], ["no", "you write it"], ["no"]] },
        { what: "Versioned migrations", cells: [["yes"], ["no", "you write it"], ["partial", "some have it"]] },
        { what: "Cross-tab sync", cells: [["yes"], ["partial", "the storage event"], ["partial", "with a plugin"]] },
        { what: "Debounced writes + flush on page hide", cells: [["yes"], ["no", "you write it"], ["no"]] },
        { what: "Same format as React, Vue, Solid, Svelte", cells: [["yes"], ["no"], ["no"]] },
      ],
      fair: "If a value never expires, never changes shape and lives in one tab, localStorage is enough. The engine earns its 5 kB the first time a stored shape changes for users who already have the old one.",
    },
  },
];

export const BY_ID = Object.fromEntries(FRAMEWORKS.map((f) => [f.id, f])) as Record<Fw, Framework>;
