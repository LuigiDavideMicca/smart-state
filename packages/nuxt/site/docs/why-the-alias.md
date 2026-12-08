Nuxt already ships a `useState`: a state created on the server, shared through the payload, and kept for the life of the page. vue-smart-state also calls its composable `useState`. So this module auto-imports it as **`useSmartState`**, and the two never collide: Nuxt's stays where it is, and nothing in your app changes meaning when you add the module.

## How they differ

| | Nuxt `useState` | `useSmartState` |
| --- | --- | --- |
| Shared server → client through the payload | ✅ | ✅ |
| One state per key across components | ✅ | ✅ |
| Persisted across sessions (storage, cookies) | ❌ | ✅ |
| Schema validation, versioned migrations | ❌ | ✅ |
| Cross-tab sync, TTL, debounced writes | ❌ | ✅ |

## When to reach for which

**Nuxt's `useState`** for state that belongs to one request and one visit: a value the server fetched or computed, which the page needs in the browser too, and which should be gone on the next visit.

**`useSmartState`** when the value also belongs to the browser: a preference, a draft, a consent choice, a value that should outlive the tab or follow the visitor into the next one. With [`useCookieStorage()`](/docs/cookies) the server renders it from the first byte; with `localStorage` it arrives right after the page mounts.

A `useSmartState` call without `persist` is still a state shared by key and carried in the payload, with a functional setter, `reset()` and `clear()`. The two live side by side in one app without conflict.

## What the composable is

`useSmartState` is vue-smart-state's `useState` with three things around it, all about server rendering:

- **On the server**, it reads storage once per key per request, puts the value in the payload, and writes every change through the storage, as `Set-Cookie` with `useCookieStorage()`. See [Writing on the server](/docs/server-writes).
- **In the browser**, vue-smart-state owns the state, with the real initial value. The payload seeds it when storage holds nothing usable, and storage the server could not read is applied after mount. See [Payload and hydration](/docs/payload-and-hydration).
- **Everywhere**, one state per key per app, released when its last component unmounts.

Everything else — persistence, TTL, validation, migrations, sync, debouncing — is vue-smart-state's, and behaves the same way here as it does there.
