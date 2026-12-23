---
title: Stability and versioning
description: "What 1.0 promises: the public API, semver, the stored format and the supported versions."
group: Reference
order: 160
---

smart-state 1.0 is a promise: what this page lists keeps working across every 1.x release.

## What is public

- The exports of each package's main entry: `@smart-state/core`, `@smart-state/react`, `@smart-state/react/server`, `@smart-state/vue`, `@smart-state/nuxt`, `@smart-state/solid` and `@smart-state/svelte`.
- The opt-in entries of the core: `@smart-state/core/idb`, `/serializers`, `/crypto` and `/devtools`.
- Every option, with its name, its default and its meaning.

`@smart-state/core/internal` is not public. The adapters are built on it and it changes whenever they need it to. Don't import from it.

## Semantic versioning

- A **patch** fixes a bug and changes nothing you rely on.
- A **minor** adds something: an option, an export, a newly supported framework major.
- A **major** removes or changes something public. It comes with a migration guide.

## The stored format

What a state writes to storage is a promise that outlives majors: a value written by any 1.x release reads the same in 2.x. The format is a plain serialized value, or, with a `ttl` or a `version`, the envelope `{"__vss":1,"value":"…","expires":…,"v":…}`. It is locked byte for byte by fixtures that every package's tests read. Your users' data never needs a migration because of smart-state itself; `version` and `migrate` are for changes you make to its shape.

## Supported frameworks and runtimes

| | Supported |
| --- | --- |
| React | 18 and 19 |
| Vue | 3.3 and later 3.x |
| Nuxt | 3.15 and later 3.x, 4 |
| Solid | 1.8 and later 1.x, 2 |
| Svelte | 5.7 and later 5.x |
| Node | the active LTS lines (20, 22, 24 today) |
| Browsers | see [browser support](/docs/browser-support) |

Each listed version is tested: unit tests and the conformance suite on the latest version, and smoke apps that install the published tarballs on the oldest. Support for a new framework major arrives in a minor, once it is tested. Dropping a framework major is a major. A Node line that reaches end of life is dropped in a minor, and the changelog announces it one minor ahead.

## Deprecations

Anything on its way out logs a warning in development builds for at least one minor before a major removes it. The warning names what to use instead.
