---
title: Moving to 1.1
description: "A security fix for Nuxt, the behaviours that changed since 1.0, and what is new."
group: Reference
order: 185
---

Most apps move from 1.0 to 1.1 by updating the version. The stored format is the same, and no export of a public entry was removed. A few behaviours did change, and one of them fixes a leak in the Nuxt module. Read the list before you update.

```bash
npm install @smart-state/react@^1.1   # or vue, nuxt, solid, svelte, core
```

Update every `@smart-state/*` package of an app together.

## Security: `partialize` in Nuxt

In 1.0, `@smart-state/nuxt` ignored `partialize` when it wrote a state **from the server**. With `useCookieStorage()`, fields you had left out could reach the visitor's cookie in the `Set-Cookie` header. Writes from the browser were not affected.

If you used `partialize` with a cookie in Nuxt to keep a sensitive field out of storage:

1. Update to 1.1.
2. Consider those fields exposed in the cookies already written: they sit on visitors' devices and travel with every request. Rotate what can be rotated, such as tokens.
3. Clear or rewrite those cookies. The next write from 1.1 replaces a cookie with one that respects `partialize`.

One thing did not change: the value a server renders still travels to the browser in the Nuxt payload, whole. `partialize` decides what is stored, not what is sent in the page. For a state with a field the page must not carry, do not set that field on the server, or pass `payloadKey: false`.

## What may need a change

**One state per storage and key.** In 1.0, two states on one key with two different custom storages shared one value. Now each storage has its own. The storage object is what tells them apart, so create a custom storage **once**, in a module, or give it a `name`:

```ts
const vault: StorageLike = {
  name: 'vault', // two objects with this name are one storage
  getItem: (key) => …,
  setItem: (key, value) => …,
  removeItem: (key) => …,
}
```

An unnamed storage written inline in two components now gives two states that do not see each other; a development warning says so. The storages of the packages are already covered: `cookieStorage()`, `useCookieStorage()`, `indexedDBStorage()` and `urlStorage()` carry a name. `memoryStorage()` and `fallbackStorage()` do not, so create those once.

If one component is given another unnamed storage object under the same key (another account's, say), its state moves to it: writes go there and the value is read again. In 1.0 it stayed on the first.

**A named storage has its own broadcast channel**: `vss:<name>:<key>` instead of `vss:<key>`. IndexedDB and cookies have a name since 1.1, so a tab still running 1.0 and a tab running 1.1 do not hear each other over a `BroadcastChannel` for states kept there. Both still read and write the same entries. It ends when the old tab reloads. `localStorage` and `sessionStorage` kept their channels.

**An update made before an async storage answers runs on the stored value.** `set((n) => n + 1)` called while IndexedDB is still reading used to add to the initial value, and replaced what was stored. Now the updater runs on the stored value once it arrives. A plain value still wins over the stored one.

**Writing the same value renews the `ttl`.** In 1.0 it did nothing, so a session renewed with an equal value still expired.

**Vue: a function as the initial value is called.** `useState(() => load())` now runs the function once and starts from its result, as in the other packages. If you kept a function as the state itself, wrap it: `useState(() => fn)`.

**`@smart-state/core/internal` changed.** `joinChannel`, `releaseStore` and other plumbing are gone. That entry is not covered by semver, but if you wrote a binding on it, compare it with [the React one](https://github.com/LuigiDavideMicca/smart-state/blob/main/packages/react/src/hooks.ts).

## Fixed along the way

- Vue: the setter reaches the store synchronously.
- Nuxt: a page from a shared cache (`swr`, `isr`) hydrates without a mismatch, and every `NUXT_PUBLIC_SMART_STATE_*` variable works without setting the option in `nuxt.config` first.
- Nuxt: the module's server code no longer reaches the browser.
- Solid: 1.0 made bundlers keep all of `solid-js` (12 kB of it instead of 3). 1.1 does not.
- Two bundles on one page, or the ESM and CJS copies of the engine, share one store per key when both are 1.1.

## What is new

- [Lite entries](/docs/lite) on an engine about a third smaller, and `lite: true` for Nuxt.
- [State in the URL](/docs/url-state), [undo and redo](/docs/history), and [compression](/docs/serializers#compression).
- [Selectors](/docs/selectors) and [hydration status](/docs/hydration) in every package.
- [`pauseSmartStates` and `clearSmartStates`](/docs/consent) for cookie consent and "delete my data".
- [`configureSmartState`](/docs/app-settings): a key prefix, one error handler, Web Workers.
- [`declareSmartState` and `loadSmartState`](/docs/outside-react#declare-a-key-before-using-it): a key without a component.
- [`memoryStorage` and `fallbackStorage`](/docs/persistence#when-storage-may-be-missing).
- New options: [`onExpire`](/docs/ttl#when-it-expires), [`partialize` by path](/docs/serializers#persisting-part-of-a-value), cookie [`maxAge` and `partitioned`](/docs/cookies-and-ssr#cookiestorage), and [key rotation](/docs/encryption#changing-the-key) for encryption.
- Helpers for options you already use: [`throttle()`](/docs/debounce-and-flush#throttle-instead) for `writeDebounce`, which also takes `0`, and [`migrations()`](/docs/validation-and-migrations#one-step-per-version) for `migrate`.
- [`refreshStorage`](/docs/persistence#which-storage), for a storage that changes from outside.
- New controls: `whenHydrated()` and `persistent()`.
