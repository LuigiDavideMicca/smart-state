---
title: Module options
description: App-wide defaults for useSmartState and useCookieStorage in nuxt.config, and NUXT_PUBLIC_ variables that change them per deploy.
group: Start
order: 20
---

The module works with no configuration. When most of your states share the same options, set them once in `nuxt.config`, under `smartState`, and every call starts from them. A call's own options always win.

## Defaults for the whole app

```ts title=nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  smartState: {
    // defaults for every useSmartState call
    defaults: { persist: true, syncTabs: 'broadcast', writeDebounce: 200 },
    // defaults for every useCookieStorage()
    cookie: { days: 30, sameSite: 'strict', secure: false },
  },
})
```

```vue title=app/components/Settings.vue
<script setup lang="ts">
// persisted, synced across tabs and debounced, from the defaults above
const [prefs] = useSmartState({ compact: false }, { storageKey: 'prefs' })
// a call's own options win
const [draft] = useSmartState('', { storageKey: 'draft', persist: false })
// a 30-day strict cookie
const [theme] = useSmartState('light', { storageKey: 'theme', storage: useCookieStorage() })
// days: 1 overrides just this one
const [banner] = useSmartState(true, { storageKey: 'banner', storage: useCookieStorage({ days: 1 }) })
</script>
```

## `defaults`

The options of `useSmartState` that can live in a config file, because they are plain values:

| Option | What it sets |
| --- | --- |
| `persist` | Persist to storage. |
| `storageType` | `'local'` or `'session'`. |
| `syncTabs` | `true`, `'storage'` or `'broadcast'`. |
| `ttl` | Milliseconds a stored value stays fresh. |
| `writeDebounce` | Milliseconds to wait before writing. |
| `hydrate` | `'immediate'` or `'mounted'`. |
| `deepWatch` | Persist nested mutations. |
| `shallow` | A `shallowRef` instead of a `ref`. |
| `mergeDefaults` | `true` or `false`; a merge function belongs to the call. |

A default `persist` applies only to calls with a `storageKey`. State without one stays in memory, without a warning, so a `persist: true` default does not turn every counter in the app into a storage entry.

Functions, schemas and storage objects are not plain values, so they are set per call: `storage`, `serializer`, `schema`, `parse`, `migrate`, `onError`, and the `version` that goes with a `migrate`. The type of `defaults` refuses them.

## `cookie`

The options of [`useCookieStorage()`](/docs/cookies), for every call that does not set them itself:

| Option | Default without config | |
| --- | --- | --- |
| `days` | `365` | Days until the cookie expires. |
| `path` | `'/'` | Cookie path. |
| `domain` | the current host | `'.example.com'` shares it with subdomains. |
| `sameSite` | `'lax'` | `'lax'`, `'strict'` or `'none'`. |
| `secure` | `false` | The `Secure` attribute; always sent with `sameSite: 'none'`. |

They reach `useCookieStorage()` only. The plain `cookieStorage()`, auto-imported too, takes its options from the call alone.

## Changing them per deploy

The module writes its options into the **public runtime config**, under `smartState`, and reads them from there at run time. So Nuxt's environment variables override them like any other runtime config key, as long as the key is set in `nuxt.config`. With `secure: false` above:

```bash
NUXT_PUBLIC_SMART_STATE_COOKIE_SECURE=true
```

turns on secure cookies in production only, with no change to the code. The same pattern reaches every key that is set:

```bash
NUXT_PUBLIC_SMART_STATE_DEFAULTS_WRITE_DEBOUNCE=500
NUXT_PUBLIC_SMART_STATE_COOKIE_SAME_SITE=lax
```

A key you never set in `nuxt.config` has nothing for a variable to override: set it there first, even to its default value.

You can also write the options straight into `runtimeConfig.public.smartState`. Those values are merged over the `smartState` key, one option at a time.

### Public means public

The runtime config's `public` half is sent to the browser with the page. Everything here is a cookie attribute or a timing, which the browser sees anyway; never put a secret next to it.

## Typing the config

The `smartState` key is typed by the module, so `nuxt.config.ts` checks it as you write. To build the options elsewhere, import the type:

```ts
import type { ModuleOptions } from '@smart-state/nuxt'

export const smartState: ModuleOptions = {
  defaults: { persist: true, syncTabs: 'broadcast' },
  cookie: { sameSite: 'strict' },
}
```
