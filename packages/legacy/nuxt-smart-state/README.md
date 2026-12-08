# nuxt-smart-state has moved to [`@smart-state/nuxt`](https://www.npmjs.com/package/@smart-state/nuxt)

`nuxt-smart-state` is now **[`@smart-state/nuxt`](https://www.npmjs.com/package/@smart-state/nuxt)**, part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): one engine and one stored format for React, Vue, Nuxt, Solid, Svelte and plain TypeScript.

This final release, 0.5.0, re-exports `@smart-state/nuxt` and prints nothing: apps that use `nuxt-smart-state` keep working, and the values they stored read as before. It will receive no further releases; new features and fixes land in `@smart-state/nuxt`.

## Move in two steps

```bash
npm uninstall nuxt-smart-state
npm install @smart-state/nuxt
```

```diff
 export default defineNuxtConfig({
-  modules: ['nuxt-smart-state'],
+  modules: ['@smart-state/nuxt'],
   smartState: { /* unchanged */ }
 })
```

Same auto-imports (`useSmartState`, `useCookieStorage`, `cookieStorage`), same `smartState` options, same data.

Docs and the full migration guide: [smart-state.luigimicca.com/migrate](https://smart-state.luigimicca.com/migrate).

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
