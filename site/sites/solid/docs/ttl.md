---
title: TTL and expiry
description: "Solid signals that expire on their own, counted from the last write: on time in every open tab, and removed from storage."
group: Guides
order: 40
---

`ttl` is how many milliseconds a persisted value stays fresh. When it runs out, the state goes back to its initial value: the accessor returns it, everything reading it re-runs, and the stored entry is dropped.

```ts
const [session, setSession] = createSmartState<string | null>(null, {
  persist: true,
  storageKey: 'session',
  ttl: 15 * 60 * 1000, // 15 minutes without a write
})
```

`ttl` needs `persist`: on a state that doesn't persist it is a type error.

## Counted from the last write

The clock starts at the last write, and every write starts it again. Reading doesn't. Setting the value it already holds counts as a write. It is a sliding expiry: a value the user keeps changing stays, a value left alone expires. For a fixed deadline from the first write, write once and leave it.

## What expiry does

- **On time, in memory.** A timer fires when the value expires. The accessor returns the initial value, and the effects and JSX that read it update, with no reload and no polling of your own. Every open tab holding the key does the same, since each reads the same deadline.
- **In storage.** An open tab removes the expired entry on time, unless another tab renewed it. One that expired while no tab was open is removed the next time it is read, and that read gets the initial value.

A `ttl` longer than the 24.8 days a single `setTimeout` can wait is handled: the timer waits in steps, and an open tab still resets on time.

`onExpire` is called when the value expires in an open tab, and when a read finds an entry that expired in the meantime: `createSmartState('', { …, onExpire: () => location.assign('/login') })`.

## Showing what is left

The deadline is stored with the value, as `expires`, a timestamp in milliseconds:

```json
{"__vss":1,"value":"{\"code\":\"482913\"}","expires":1767225600000}
```

A countdown can read it from storage instead of keeping its own clock. This is how the code demo on [the home page](/) draws its ring:

```tsx title=src/Countdown.tsx
import { createSignal, onCleanup } from 'solid-js'

const deadline = (key: string): number | null => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as { expires?: number } | null
    return typeof stored?.expires === 'number' ? stored.expires : null
  } catch {
    return null
  }
}

export function Countdown(props: { storageKey: string }) {
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => setNow(Date.now()), 250)
  onCleanup(() => clearInterval(timer))

  const seconds = () => {
    const end = deadline(props.storageKey)
    return end === null ? 0 : Math.max(0, Math.ceil((end - now()) / 1000))
  }
  return <span>{seconds()}s left</span>
}
```

## With other options

- `version` adds a `v` to the same envelope.
- A migrated value is written back with its original expiry: a migration doesn't extend its life.
- With [`writeDebounce`](/docs/debounce-and-flush), the deadline counts from the set itself, not from when the debounced write reaches storage.
- On the server, [`readSmartCookie`](/docs/solidstart#readsmartcookie) reads the same envelope and returns `undefined` for an expired cookie.

A full component with a ttl, a dismissed banner that comes back after a week, is in [the examples](/examples#a-banner-that-comes-back).
