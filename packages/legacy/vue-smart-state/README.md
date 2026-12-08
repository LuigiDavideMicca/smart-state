# vue-smart-state has moved to [`@smart-state/vue`](https://www.npmjs.com/package/@smart-state/vue)

`vue-smart-state` is now **[`@smart-state/vue`](https://www.npmjs.com/package/@smart-state/vue)**, part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): one engine and one stored format for React, Vue, Nuxt, Solid, Svelte and plain TypeScript.

This final release, 0.5.0, re-exports `@smart-state/vue` and prints nothing: apps that use `vue-smart-state` keep working, and the values they stored read as before. It will receive no further releases; new features and fixes land in `@smart-state/vue`.

## Move in two steps

```bash
npm uninstall vue-smart-state
npm install @smart-state/vue
```

| Before | After |
| --- | --- |
| `import { useState } from 'vue-smart-state'` | `import { useState } from '@smart-state/vue'` |

Same API, same options, same data. Log messages now start with `[smart-state]`.

Docs and the full migration guide: [smart-state.luigimicca.com/migrate](https://smart-state.luigimicca.com/migrate).

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
