---
title: Why useSmartState
description: Nuxt already has a useState. Why the module adds useSmartState beside it, and when to reach for useState, useCookie or this.
group: Reference
order: 90
---

Nuxt auto-imports a `useState` of its own: a state created on the server, shared through the payload, and gone at the next visit. `@smart-state/vue`, the library under this module, also calls its composable `useState`. Two auto-imports with one name cannot coexist, and replacing Nuxt's would change the meaning of code you already have. So the module auto-imports its composable as **`useSmartState`**, and Nuxt's `useState` stays exactly where it was.

## Why not just useState

- **Nothing in your app changes meaning.** Every `useState` you wrote before adding the module is still Nuxt's, with Nuxt's behaviour. Adding the module adds a name; it takes none away.
- **The call says what it does.** A reader who sees `useSmartState` knows the value may come from storage, may outlive the visit and may be shared with other tabs. A `useState` that sometimes means one thing and sometimes the other would hide that.
- **It is the family's name.** The React package's hook is `useSmartState` too, so code and search results read the same across a Nuxt app and a React one that share data.

The `useSmartState` you call is not `@smart-state/vue`'s `useState` renamed: it wraps it with the server-side half (request cookies, `Set-Cookie`, the payload, one state per key). Importing `useState` from `@smart-state/vue` by hand inside a Nuxt app gets you none of that, so let the auto-import do it.

## Next to Nuxt's useState and useCookie

| | Nuxt `useState` | Nuxt `useCookie` | `useSmartState` |
| --- | --- | --- | --- |
| Server value reaches the client | Yes, in the payload | Yes, it is the cookie | Yes, in the payload |
| Survives a reload | No | Yes, in a cookie | Yes: cookie, `localStorage` or `sessionStorage` |
| Server renders the stored value | Nothing is stored | Yes | Yes, with `useCookieStorage()` |
| TTL, checked on every read | No | The cookie's `maxAge` | Yes |
| Versioned migrations, schema validation | No | No | Yes |
| Cross-tab sync | No | In recent Nuxt versions | Yes, storage event or `BroadcastChannel` |
| Debounced writes | No | No | Yes |

## When to reach for which

**Nuxt's `useState`** for state that belongs to one request and one visit: a value the server fetched or computed, which the page needs in the browser too, and which should be gone next time.

**Nuxt's `useCookie`** for a cookie that is not app state: one another service reads, one with a fixed format, one you only pass through.

**`useSmartState`** when the value belongs to the visitor: a preference, a draft, a consent choice, a value that should outlive the tab or follow the visitor into the next one. With [`useCookieStorage()`](/docs/cookies) the server renders it from the first byte; with `localStorage` it arrives right after the page mounts.

A `useSmartState` call without `persist` is still a state shared by key and carried in the payload, with a functional setter, `reset()` and `clear()`. All three live side by side in one app without conflict.

## What the composable is

`useSmartState` is `@smart-state/vue`'s `useState` with three things around it, all about server rendering:

- **On the server**, it reads storage once per key per request, puts the value in the payload, and writes every change through the storage, as `Set-Cookie` with `useCookieStorage()`. See [Writing on the server](/docs/server-writes).
- **In the browser**, `@smart-state/vue` owns the state, with the real initial value. The payload seeds it when storage holds nothing usable, and storage the server could not read is applied after mount. See [Payload and hydration](/docs/payload-and-hydration).
- **Everywhere**, one state per key per app, released when its last component unmounts.

Everything else (persistence, TTL, validation, migrations, sync, debouncing) is `@smart-state/vue`'s, and behaves here exactly as it does in a plain Vue app.
