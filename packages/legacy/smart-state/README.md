# smart-state has moved to [`@smart-state/react`](https://www.npmjs.com/package/@smart-state/react)

`smart-state` is now **[`@smart-state/react`](https://www.npmjs.com/package/@smart-state/react)**, part of the [smart-state family](https://github.com/LuigiDavideMicca/smart-state): one engine and one stored format for React, Vue, Nuxt, Solid, Svelte and plain TypeScript.

This final release, 0.5.0, re-exports `@smart-state/react` and prints nothing: apps that use `smart-state` keep working, and the values they stored read as before. It will receive no further releases; new features and fixes land in `@smart-state/react`.

## Move in two steps

```bash
npm uninstall smart-state
npm install @smart-state/react
```

| Before | After |
| --- | --- |
| `import { useSmartState } from 'smart-state'` | `import { useSmartState } from '@smart-state/react'` |
| `import { readSmartCookie } from 'smart-state/server'` | `import { readSmartCookie } from '@smart-state/react/server'` |
| `declare module 'smart-state' { interface SmartStateRegistry … }` | `declare module '@smart-state/react' { … }` |

Same API, same options, same data. Until you move, `declare module 'smart-state'` keeps typing your keys.

Docs and the full migration guide: [smart-state.luigimicca.com/migrate](https://smart-state.luigimicca.com/migrate).

## Sponsors

smart-state is free and MIT-licensed. If your team relies on it, [sponsoring it](https://github.com/sponsors/LuigiDavideMicca) pays for the time that keeps it maintained.

[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/LuigiDavideMicca)

## License

[MIT](./LICENSE) © [Luigi Davide Micca](https://luigimicca.com)
