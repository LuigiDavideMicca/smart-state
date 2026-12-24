---
title: Payload and hydration
description: How a value travels from the server to the client, which one wins, and how the page hydrates without a mismatch.
group: Server rendering
order: 50
---

A server-rendered page is rendered twice: once on the server, to HTML, and once in the browser, where Vue hydrates that HTML. `useSmartState` makes the two renders agree, carries the server's value across, and from then on behaves in the browser exactly as `@smart-state/vue` does.

## The payload

A value set during SSR travels to the client in the Nuxt payload, like a value of Nuxt's own `useState`:

```ts
const [locale, setLocale] = useSmartState('en', {
  persist: true,
  storageKey: 'locale',
})

if (import.meta.server) {
  const header = useRequestHeaders(['accept-language'])['accept-language'] ?? ''
  if (header.startsWith('it')) setLocale('it') // reaches the client in the payload
}
```

- It is keyed on the `storageKey`. Give a different key with `payloadKey`, or turn it off with `payloadKey: false`.
- Like Nuxt's `useState`, it needs a JSON-serializable value.
- It carries the whole value, fields left out by `partialize` included: that option decides what is stored. For a state with a field the page must not carry, do not set the field on the server, or pass `payloadKey: false`.
- A call with neither a `storageKey` nor a `payloadKey` has no key, and no payload.

### Which value wins

In the browser the order is deliberate:

1. **A value the visitor stored on their device**,
2. then **the value the server computed**,
3. then **the initial value**.

The payload only fills in when storage holds nothing usable: nothing stored, an expired entry, or one that `schema` or `parse` rejected. A server value adopted that way is then stored on the device. And `reset()`, `clear()`, an expiry or a removal in another tab go back to the initial value, never to the server's.

### The payload is validated too

Payload values crossed the wire from the server, so they are treated like stored values: `schema` (or `parse`) checks them in the browser, and a rejected value is ignored and reported to `onError`, as a rejected stored value is. `version`, `migrate` and `mergeDefaults` do not apply to it: the payload was written by the same deploy that reads it.

## Hydration

The first render in the browser has to match the server's HTML. What the browser reads during that render depends on whether the server could read the same storage:

| Storage | On a server-rendered page |
| --- | --- |
| `useCookieStorage()` | Read during setup, on both sides: the page hydrates straight into the stored value. |
| `localStorage`, `sessionStorage` | Applied **after mount**: the page first shows what the server rendered, then switches to the stored value, without a hydration mismatch. |
| `cookieStorage()`, a custom backend | After mount, like `localStorage`. |

After hydration (a client-side navigation, a component mounted later, a page rendered only in the browser) storage is read at once, during setup, whatever it is.

In two cases the server never saw the visitor's cookie, so `useCookieStorage()` waits for the mount like the rest:

- **Prerendered pages** (`nuxi generate`, `prerender` route rules) were rendered at build time. The module detects this from the payload and waits.
- **Pages from a shared cache** (ISR, `swr` route rules, a CDN) were rendered for someone else. The visitor's cookie is applied after mount, without a mismatch: they see the cached value for a moment first. Do not set a cookie state while such a page renders: every visitor's cookie would then be overwritten with the value set for the cache.

### Choosing it yourself

`hydrate: 'immediate'` reads storage during setup, always. `hydrate: 'mounted'` reads it after mount, always. With neither, the module chooses as in the table above, which is right for nearly every page.

### Setting a value before mount

While a page hydrates with storage applied after mount, the state shows what the server rendered until the mount. A value set during setup in that window is replaced by the stored one at mount, and a console warning says so. Set it in `onMounted` or in an event handler instead, once the stored value is in.

## One state per key

Like Nuxt's `useState`, every call with the same key (`payloadKey`, or else `storageKey`) gets the same state, on the server and in the browser. Two components using `theme` see each other's changes, and a component mounted later sees the current value.

- **The first call creates the state**, so its initial value applies; later calls with the same key reuse it, and their options are merged in. Give every call for one key the same options, ideally from one composable: on the server each call writes through its own storage options, and differing ones would disagree between server and client.
- **The state is released when the last component using it unmounts.** Its value stays in the payload and in storage for the next one, so keys that change (`'post-' + id`) do not pile up in memory. A state first used outside a component, in a plugin or a store, is kept for the life of the app.
- **`payloadKey: false`** gives each call its own ref. Instances persisting under the same storage and key still stay in step, through `@smart-state/vue`.
