---
title: Devtools
description: Every keyed state in the Redux DevTools extension, with time travel.
group: Features
order: 140
---

`connectDevtools()`, from `@smart-state/core/devtools`, shows every keyed state in the [Redux DevTools](https://github.com/reduxjs/redux-devtools) browser extension. About 0.45 kB on top of the core.

```ts check
import { connectDevtools } from '@smart-state/core/devtools'

// once, at startup
const disconnect = connectDevtools({ name: 'my app', keys: ['cart', 'theme'] })
export default disconnect
```

- Every change of a keyed state is an action named `set <key>`.
- The state shown holds every key seen so far (or only those in `keys`).
- Jumping to a past state in the extension sets those values back, in every binding that uses them.
- It does nothing without the extension, and nothing in production builds.
