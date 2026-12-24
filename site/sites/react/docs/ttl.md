---
title: TTL and expiry
description: React state that expires on its own, in every open tab and in storage, counted from the last write.
group: Guides
order: 30
---

`ttl` is how many milliseconds a persisted value stays fresh. Past it, the value is gone: from React state, from every open tab, and from storage. No interval of your own, no cleanup effect.

```tsx
// a session token that expires after 15 minutes without a write
const [token, setToken] = useSmartState('', {
  persist: true,
  storageKey: 'token',
  ttl: 15 * 60 * 1000,
})
```

## Counted from the last write

The clock starts at the last *write*: every update renews it, reading does not. It is a sliding expiry on writes, not a fixed deadline from the first one. A value the user keeps changing stays; a value left alone expires.

For a fixed deadline, write the value once and don't touch it again: "hide this banner for a week" is a `ttl` of seven days on a value set when the banner is dismissed.

## What expiry does

- **In the page, on time.** When the time runs out, the state goes back to its initial value in every open tab, and the components using it re-render. Nobody needs to reload or interact for an expired value to disappear.
- **In storage, on the next read.** An expired entry is deleted the next time it is read, and that read gets the initial value.

A `ttl` longer than the 24.8 days a single `setTimeout` can wait is handled too: an open tab still resets on time.

## In storage

A value with a `ttl` is written in an envelope that carries its deadline, in milliseconds since the epoch:

```json
{"__vss":1,"value":"{\"code\":\"482913\"}","expires":1767225600000}
```

[`readSmartCookie`](/docs/cookies-and-ssr#readsmartcookie) reads the same envelope on the server and returns `undefined` for an expired cookie, so a Server Component never renders a value the browser has already dropped.

### Showing the time left

The deadline is in storage, so a countdown can read it instead of keeping its own clock. The live demo on the [home page](/) draws its ring this way:

```tsx
const expiresAt = (key: string): number | undefined => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')?.expires
  } catch {
    return undefined
  }
}
```

## When it expires

`onExpire` is called when the value expires in an open tab, and when a read finds an entry that expired in the meantime:

```tsx
useSmartState('', { persist: true, storageKey: 'token', ttl: 15 * 60_000, onExpire: () => navigate('/login') })
```

## With other options

`ttl` combines with everything else. `version` adds a `v` to the same envelope; a migrated value is written back with its original expiry; and with [`writeDebounce`](/docs/debounce-and-flush) the deadline counts from the update itself, not from the moment the debounced write lands in storage.
