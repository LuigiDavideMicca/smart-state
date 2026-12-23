---
title: Upgrading to 1.0
description: "From 0.5 to 1.0: what can need a change, and what you get."
group: Reference
order: 190
---

Most apps move from 0.5 to 1.0 by changing a version number. Stored data needs nothing: the format is the same byte for byte, in both directions.

## Install

```bash
npm install @smart-state/react@^1   # or vue, nuxt, solid, svelte, core
```

The old package names (`smart-state`, `vue-smart-state`, `nuxt-smart-state`) stay at 0.5 and are deprecated: see [moving to the new names](/migrate) first if you still use them.

## What may need to change

**`flush()` returns a promise.** It resolves once every write has landed. Code that ignores the result keeps working. In tests, `act(() => controls.flush())` now hands React an async callback; write `act(() => void controls.flush())`, or `await act(() => controls.flush())`.

**Plumbing moved to `@smart-state/core/internal`.** `smartStore`, `localStore`, `releaseStore`, `bindSmartState`, `watchSmartState`, `peekSmartState`, `decodeStored`, `encodeEnvelope`, `isEnvelope`, `cookieValue`, `channelName`, `joinChannel`, `listenToStorage`, `peersOf`, `forgetPeers`, `persistOf` and `resolveInitial` are no longer exported by `@smart-state/core`. They were for the adapters; if you used one, import it from `/internal`, which semver does not cover.

**`syncTabs: true` with a custom `storage` means `'broadcast'`.** A custom storage fires no `storage` event, so `true` never synced anything there. It now uses a BroadcastChannel. `'storage'` with a custom storage warns in development.

**Vue: `hydrate` defaults to `'auto'`.** A component hydrating server HTML reads storage after mount, so there is no hydration mismatch. Everywhere else it reads at once, as before. Pass `hydrate: 'immediate'` for the 0.5 behaviour.

**Vue: one store per key.** `useState` is now a binding of the same engine as every other package. Two `useState` calls on one key share their options: the first call's initial value wins, and the store's `writeDebounce` and `ttl` apply to both. A value from another tab that fails validation is reported and the state keeps its value (in 0.5 it went back to the initial value). A serializer that throws is reported at the first write, not at setup.

**Supported versions changed.** Each peer range now ends at the last framework major that is tested, and some floors went up: React 18–19, Vue 3.3 and later 3.x, Nuxt 3.15+ and 4, Solid 1.8+ and 2, Svelte 5.7 and later 5.x, Node 20 and later. Vue 3.2 is no longer in range.

**A value whose `ttl` runs out in an open tab is removed from storage**, not only reset in memory (after checking storage for a renewal another tab wrote).

## What you get

- [Async storage](/docs/async-storage): IndexedDB, AsyncStorage, localForage, with a [hydration API](/docs/hydration) to know when the value has arrived.
- `partialize`, and [`richJson`](/docs/serializers) for Date, Map, Set and BigInt.
- [Encryption](/docs/encryption) and [devtools](/docs/devtools).
- Vue: `useSmartSelector` and the by-key functions. Solid: `destroy()` and an accessor `storageKey`. Svelte: no repeated decoding outside effects, and hydration without attribute mismatches.
