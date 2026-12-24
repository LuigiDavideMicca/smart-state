---
title: TTL and expiry
description: Values that expire on their own, in every open tab and in storage, counted from the last write.
group: Guides
order: 40
---

`ttl` is how many milliseconds a persisted value stays fresh. When it runs out, the state goes back to its initial value: in memory, in every open tab, and in storage. Every template reading `.current` updates on its own, with no reload and no timer of yours.

```ts
const session = smartState<string | null>(null, {
  persist: true,
  storageKey: 'session',
  ttl: 15 * 60_000, // 15 minutes without a write
})
```

## Counted from the last write

The clock starts at the last write, and every write starts it again; reads do not. Assigning the value it already holds counts as a write. It is a sliding expiry, not a fixed deadline from the first write: a value the user keeps changing stays, a value left alone expires.

For a deadline that must not move, write the value once and leave it alone, or store the deadline inside the value and check it yourself.

## What expiry looks like

The state falls back to its initial value, and every reader re-runs: an `{#if}` switches branch, a `$derived` recomputes. The third demo on [the home page](/) is a six-digit code with a 15-second ttl:

```svelte title=Code.svelte
<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  type Otp = { code: string } | null

  const otp = smartState<Otp>(null, {
    persist: true,
    storageKey: 'otp',
    ttl: 15_000, // gone in 15 s, everywhere
    syncTabs: 'broadcast',
  })

  const send = () => {
    const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
    otp.current = { code: String(n).padStart(6, '0') }
  }
</script>

{#if otp.current}
  <p>Your code: <code>{otp.current.code}</code></p>
{:else}
  <button onclick={send}>Send me a code</button>
{/if}
```

The timer runs while something reads the state, which a template always does. A state nobody reads has no timer, and does not need one: the next read checks the deadline, and an expired value reads as the initial value.

`onExpire` is called when the value expires in an open tab, and when a read finds an entry that expired in the meantime: `smartState('', { …, onExpire: () => location.assign('/login') })`.

## In storage

A value with a `ttl` is stored in an envelope that carries its deadline, in milliseconds since the epoch:

```json
{"__vss":1,"value":"{\"code\":\"042917\"}","expires":1767225600000}
```

An expired entry is deleted by the open tab when its time runs out, or by the next read. On the server, [`readSmartCookie`](/docs/sveltekit#the-cookie-recipe) understands the same envelope and returns `undefined` for an expired cookie, so a server load never renders a value the browser would throw away.

A `ttl` longer than the 24.8 days a single `setTimeout` can wait is handled: an open tab still resets on time.

## With other options

- With `version`, the envelope gets a `v` too, and a migrated value is written back with its original deadline.
- With [`writeDebounce`](/docs/debounce-and-flush), the deadline counts from the assignment, not from the moment the debounced write lands.
- With `syncTabs`, every tab expires the value at the same moment, because they share the deadline written in storage.
- `reset()` writes the initial value with a fresh deadline; `clear()` removes the entry and its deadline.
