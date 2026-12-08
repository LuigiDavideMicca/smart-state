# Changelog of the smart-state family

Each package has its own CHANGELOG.md, written by release-please from the commits. This file tells the story of the family as a whole.

## 0.5.0: one family, one engine

`smart-state` (React), `vue-smart-state` and `nuxt-smart-state` were three repositories and two independent implementations of one idea, kept compatible by tests that pinned the stored bytes. They are now one repository and one engine, with two new bindings.

### The move

| Was | Is |
| --- | --- |
| `smart-state` 0.4.1 | `@smart-state/react` 0.5.0 |
| `smart-state/server` | `@smart-state/react/server` |
| `vue-smart-state` 0.4.0 | `@smart-state/vue` 0.5.0 |
| `nuxt-smart-state` 0.4.0 | `@smart-state/nuxt` 0.5.0 |
| — | `@smart-state/core` 0.5.0: the engine, and a vanilla `createSmartState` |
| — | `@smart-state/solid` 0.5.0 |
| — | `@smart-state/svelte` 0.5.0 |

`smart-state`, `vue-smart-state` and `nuxt-smart-state` 0.5.0 are their final releases: they re-export the new packages, print nothing, and keep existing apps working. How to move: [MIGRATING.md](MIGRATING.md). The repositories of Vue and Nuxt were imported here with their full history; every framework keeps a site of its own, written for its developers (react-, vue-, nuxt-, solid- and svelte-smart-state.luigimicca.com), beside the family's site at smart-state.luigimicca.com, all cross-linked.

### What stayed the same

- The stored format, byte for byte, now in fixtures every package runs.
- The public API and behaviour of React and Vue: every test of `smart-state` and `vue-smart-state` passes unchanged against the new packages, and so does every test of `nuxt-smart-state`.
- Intentional differences between the bindings: Vue's state is a `Ref` you can mutate (with `deepWatch`), its storage key can be reactive, it has `hydrate: 'mounted'` and keeps an initial value per instance; React has a lazy initializer, `useSmartSelector`, shares the first initial value of a key, and separates the `'use client'` hooks from `/server`.

### What changed

- **`@smart-state/core`** holds decoding (TTL, version, migrate, schema, parse, serializer), cookies, `readSmartCookie`, cross-tab channels and the keyed stores that free a key when its last user leaves. React, Solid, Svelte and vanilla bind to its stores; Vue keeps its own instance model, built on the same decoding, cookies and channels.
- **Same-tab sync across bindings.** A core store and a Vue `useState` on the same key in one page now hear each other's writes directly (before, only a BroadcastChannel joined them, and only across tabs or separate bundles).
- **Aligned on purpose** (the two implementations had drifted apart):
  - error messages for a value from a newer version and for a schema failure now read the same everywhere, and name the key (React's wording changes);
  - `cookieStorage()` returns the same object for the same options in React too, as it did in Vue;
  - a cookie over the 4 KB limit reports `cookie "k" is N bytes, over the 4096-byte limit` everywhere;
  - log messages start with `[smart-state]` in every package (Vue and Nuxt said `[vue-smart-state]` and `[nuxt-smart-state]`).
- **Kept as they are, and documented** (differences found while merging, not bugs):
  - an async schema: React reports it with `console.error`, Vue through `onError` (`'read'`);
  - with `writeDebounce` and `syncTabs: 'broadcast'`, Vue tells other tabs at once and writes storage later; React tells them when it writes;
  - `mergeDefaults` merges "plain objects": React checks the prototype, Vue checks `Object.prototype.toString`, so a class instance merges in Vue only.
- **Size**: each binding's entry, engine included, is under 4 kB min+gzip, checked in CI.
- **Tooling**: one Bun workspace, one release PR for every package (release-please, linked versions), publishing by hand from a workflow with npm provenance.
