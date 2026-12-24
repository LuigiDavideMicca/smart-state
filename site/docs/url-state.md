---
title: State in the URL
description: "urlStorage keeps a state in the query string or the hash: links that restore a page, the back button, and the server reading the same value."
group: Features
order: 95
---

Filters, a tab, a page number: state that a link should carry. `urlStorage()`, from `@smart-state/core/url`, is a storage over the page's URL.

```ts check
import { createSmartState } from '@smart-state/core'
import { bare, urlStorage } from '@smart-state/core/url'

export const tab = createSmartState('all', {
  persist: true,
  storageKey: 'tab',
  storage: urlStorage(),
  serializer: bare
})

tab.set('orders') // the address bar shows ?tab=orders
```

Pass it as `storage` in any package. The rest of the URL, other parameters included, stays as it was.

## Options

| Option | Default | |
| --- | --- | --- |
| `in` | `'search'` | `'search'` for the query string, `'hash'` for the part after `#`. |
| `history` | `'replace'` | `'replace'` rewrites the current history entry. `'push'` adds one per write, so the back button undoes the change. |

The state follows the back and forward buttons. Calls with the same options return the same storage, so writing `urlStorage()` inline is fine. Use one `history` mode per key: `'replace'` and `'push'` on one key are the same state, and which of the two applies depends on the order of the calls.

## Readable values

Values are JSON by default, so a string appears with its quotes, encoded. `bare` writes strings as they are and everything else as JSON: `?tab=orders&page=2`. A string that would read back as something else, such as `"2"`, keeps its quotes.

## Validate it

A URL is typed, edited and shared by people. Give the state a `schema` or a `parse`, and a bad value falls back to the initial one:

```ts check
import { createSmartState } from '@smart-state/core'
import { bare, urlStorage } from '@smart-state/core/url'

export const page = createSmartState(1, {
  persist: true,
  storageKey: 'page',
  storage: urlStorage({ history: 'push' }),
  serializer: bare,
  parse: (value) => {
    if (typeof value !== 'number' || value < 1) throw new Error('not a page')
    return value
  }
})
```

## With a router

A router that changes the URL with `history.pushState` fires no event. Call `urlChanged()` after a navigation, and the states read the URL again:

```ts check
import { urlChanged } from '@smart-state/core/url'

declare const router: { afterEach: (run: () => void) => void }
router.afterEach(() => urlChanged())
```

## On the server

The storage reads nothing on the server. `readSmartUrl` reads the same value from the request's URL; use it as the initial value, as with [cookies](/docs/cookies-and-ssr):

```ts check
import { bare, readSmartUrl } from '@smart-state/core/url'

export function firstTab(request: Request): string {
  return readSmartUrl<string>(request.url, 'tab', { serializer: bare }) ?? 'all'
}
```

It accepts a full URL or a path with a query, takes the same `serializer`, `schema`, `parse`, `version` and `migrate` as the state, and returns `undefined` when the parameter is missing or invalid. It reads the query string only: a browser never sends the hash to a server. An async schema or serializer does not work here.
