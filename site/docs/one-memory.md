---
title: One memory, every framework
description: The format every package writes, and React, Vue, Solid, Svelte and vanilla code sharing one key.
group: Start
order: 30
---

Six packages, one engine, one format. Whichever framework wrote a value, every other one reads it: in the same tab, in another tab, after a reload, after a rewrite of your front end from one framework to another.

## The format

A value with neither `ttl` nor `version` is stored as its serialized self. With either, it goes in an envelope:

```json
{"__vss":1,"value":"{\"theme\":\"dark\"}","expires":1767225600000,"v":2}
```

- `__vss` is always `1`: it marks the envelope apart from a stored object that happens to look like one.
- `value` is the serialized value (JSON by default, or your `serializer`'s string).
- `expires` is when a [ttl](/docs/ttl) runs out, in milliseconds since the epoch.
- `v` is the [version](/docs/validation-and-migrations#versions-and-migrations).

The keys come in that order, every time. Byte-level fixtures in the repository encode and decode the same strings through every package, so a change to the format fails the build of all of them at once.

## The channels

With `syncTabs: 'broadcast'`, changes travel over a `BroadcastChannel`:

| Storage | Channel |
| --- | --- |
| `localStorage`, or a custom storage without a `name` | `vss:<storageKey>` |
| `sessionStorage` (each tab has its own, so the two never mix) | `vss:session:<storageKey>` |
| a storage with a `name`: cookies, IndexedDB, the URL, your own | `vss:<name>:<storageKey>` |

With `syncTabs: true` they travel over the browser's `storage` event, or over the channel for a custom storage. Every package uses the same names, so a React tab and a Svelte tab follow each other.

## In one page

On one page, every package shares one engine, `@smart-state/core`: a React component, a Vue widget, a Solid widget and a Svelte island on one key read and write the same store. The hero of [this site's home page](/) is exactly that: five frameworks, one key, one number.

```ts
// a React shell…
const [cart, setCart] = useSmartState<Item[]>([], { persist: true, storageKey: 'cart' })

// …and a Vue widget mounted inside it, on the same page
const [cart] = useState<Item[]>([], { persist: true, storageKey: 'cart' })

// …and a script with no framework at all
subscribeSmartState<Item[]>('cart', (items) => (badge.textContent = String(items.length)))
```

Parts of the page bundled separately (micro-frontends, islands built apart) each bring their own copy of the engine's code. From 1.1 on, the copies share their stores through one registry on the page, so a key is still one state. A part that still runs 1.0 keeps stores of its own: give the key `syncTabs: 'broadcast'` on both sides, and they follow each other over the channel.

## Moving between frameworks

Because the bytes are the same, rewriting a page from Vue to React, or from React to Svelte, keeps your users' state: the new code reads what the old code stored, ttl and version included. Use the same `storageKey`, the same `version` and the same `serializer`, and nothing needs migrating.

## What differs between packages

The options and the format are the same everywhere; what each framework hands you is its own:

| | React | Vue / Nuxt | Solid | Svelte | Vanilla |
| --- | --- | --- | --- | --- | --- |
| Value as | a value | a `Ref` | an accessor | `.current` | `get()` |
| Lazy initializer | yes | yes | yes | yes | yes |
| A key that changes | pass another key on the next render | a ref, a computed or a getter | an accessor | make a new state | make a new state |
| In-place deep edits | no | `deepWatch` | no | no | no |
| Hydration of server HTML | automatic | automatic, or choose with `hydrate` | automatic | automatic | n/a |
| By-key functions | yes | yes | yes | yes | yes |

Whatever the package, the initial value of the first state on a key wins while the key is in use. The names of the selectors and of the other functions are side by side in the [API reference](/docs/api#the-same-thing-in-each-package).

Each package's page in the [API reference](/docs/api) has the details.
