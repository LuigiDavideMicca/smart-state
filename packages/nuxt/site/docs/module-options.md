The module needs no configuration. When most of your states share the same options, set them once in `nuxt.config`, under `smartState`, and every call starts from them. A call's own options always win.

## Defaults for the whole app

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-smart-state'],
  smartState: {
    // defaults for every useSmartState call
    defaults: { persist: true, syncTabs: 'broadcast', writeDebounce: 200 },
    // defaults for every useCookieStorage()
    cookie: { days: 30, sameSite: 'strict', secure: false }
  }
})
```

```vue
<script setup lang="ts">
// persisted, synced across tabs and debounced, from the defaults above
const [prefs] = useSmartState({ compact: false }, { storageKey: 'prefs' })
// a call's own options win
const [draft] = useSmartState('', { storageKey: 'draft', persist: false })
// a 30-day strict cookie; days: 1 overrides just this one
const [theme] = useSmartState('light', { storageKey: 'theme', storage: useCookieStorage() })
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

Functions, a schema and a storage object are not plain values, so they are set per call: `storage`, `serializer`, `schema`, `parse`, `migrate`, `onError`, and the `version` that goes with a `migrate`.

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

The module writes its options into the **public runtime config**, under `smartState`, and reads them from there at run time. So, as with any runtime config key, Nuxt's environment variables can override them, provided the key is set in `nuxt.config`. With `secure: false` above:

```bash
NUXT_PUBLIC_SMART_STATE_COOKIE_SECURE=true
```

turns on secure cookies in production only, with no change to the code. A key you never set in `nuxt.config` has nothing for a variable to override: set it there first, even to its default value.

Values set directly in `runtimeConfig.public.smartState` are merged over the module options, key by key.

Since they live in the public runtime config, they are sent to the browser with the rest of it. Use them only for options like the ones above, never for secrets.
