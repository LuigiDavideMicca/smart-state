---
title: The lite entries
description: "The same API on an engine about a third smaller: what it keeps, what it leaves out, and how the two engines share a page."
group: Features
order: 155
---

Many states only need to remember a value: a theme, a dismissed banner, an open sidebar. For those, every package has a `/lite` entry: the same calls, on an engine about a third smaller. In Nuxt it is a line in `nuxt.config`.

```tsx fw=react
import { useSmartState } from '@smart-state/react/lite'

const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```ts fw=vue
import { useState } from '@smart-state/vue/lite'

const [theme, setTheme] = useState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```ts fw=nuxt title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: { lite: true }, // the same composables, on the lite engine
})
```

```tsx fw=solid
import { createSmartState } from '@smart-state/solid/lite'

const [theme, setTheme] = createSmartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```ts fw=svelte
import { smartState } from '@smart-state/svelte/lite'

const theme = smartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

```ts fw=vanilla
import { createSmartState } from '@smart-state/core/lite'

const theme = createSmartState('light', { persist: true, storageKey: 'theme', syncTabs: true })
```

## Sizes

Minified and gzipped, for each package's main import, with the engine included and the framework left out:

| Package | Main entry | `/lite` |
| --- | --- | --- |
| `@smart-state/core` | 4.2 kB | 2.7 kB |
| `@smart-state/react` | 4.2 kB | 2.6 kB |
| `@smart-state/vue` | 5.1 kB | 3.6 kB |
| `@smart-state/solid` | 4.6 kB | 3.1 kB |
| `@smart-state/svelte` | 4.9 kB | 3.3 kB |
| `@smart-state/nuxt` | 6.8 kB | 5.4 kB, with `lite: true` |

## What it does

- Persistence to `localStorage`, `sessionStorage` or any **synchronous** storage of your own.
- One value per key, shared by everything on the page.
- `syncTabs: true`, over the browser's `storage` event.
- A synchronous `serializer`, and `onError`.
- Selectors, hydration status, and the by-key functions `getSmartState`, `setSmartState`, `resetSmartState`, `clearSmartState`, `clearSmartStates`, `subscribeSmartState`, `declareSmartState` and `smartStateKeys`.
- `configureSmartState`, `pauseSmartStates` and `resumeSmartStates`.

## What it leaves out

`ttl`, `onExpire`, `version`, `migrate`, `schema`, `parse`, `writeDebounce`, `partialize`, `mergeDefaults` and `syncTabs: 'broadcast'`. These options are ignored, with a warning in development. An async storage or serializer cannot work here: the error reaches `onError`.

There is no validation, so a value of the wrong shape in storage reaches your code. Use the main entry for anything you would not trust as it is.

The lite entries do not export `loadSmartState`, the storages (`cookieStorage`, `memoryStorage`, `fallbackStorage`) or the helpers (`pick`, `omit`, `mergeDeep`, `shallowEqual`, `throttle`, `migrations`). Those come from the main entry. Importing one of them does not bring the full engine along: only the calls that make a state do.

## Both on one page

The two engines are never at work together. If any code on the page uses a main entry (a widget, a dependency, a lazy route), the full engine serves every state from then on, the lite ones included. They keep sharing by key, and nothing needs coordinating.

The stored format is the same as well. A lite state reads what the full engine wrote, an envelope with a `ttl` included, and moving a state to the main entry later is a change of one import.
