---
title: TTL and expiry
description: Values that expire on their own, in every open tab and in storage, counted from the last write.
group: Features
order: 40
---

`ttl` is how many milliseconds a persisted value stays fresh. Past it, the value is gone: from memory, from every open tab, and from storage.

```ts
// a session that expires on its own after 15 minutes without a write
{
  persist: true,
  storageKey: 'token',
  ttl: 15 * 60 * 1000,
}
```

The option is the same in every package; the [third demo on the home page](/#demos) runs it in yours.

## Counted from the last write

The clock starts at the last *write*: every update renews it, reading doesn't. Writing the value it already holds renews it too. It is a sliding expiry on writes, not an absolute deadline from the first one. A value the user keeps changing stays; a value left alone expires.

## What expiry does

- **In memory, on time.** When the time runs out, the state falls back to the initial value in every open tab, and everything using it updates. There is no need to reload for an expired value to disappear.
- **In storage.** An open tab removes the expired entry when the time runs out, unless another tab has renewed it. An entry that expired while no tab was open is removed the next time it is read, and that read gets the initial value.

A `ttl` longer than the 24.8 days `setTimeout` can wait in one go is handled too: an open tab still resets on time.

## When it expires

`onExpire` runs when the value expires in an open tab, and when a read finds an entry that expired in the meantime:

```ts
{
  persist: true,
  storageKey: 'token',
  ttl: 15 * 60 * 1000,
  onExpire: () => location.assign('/login'),
}
```

## In storage

A value with a `ttl` is written in an envelope that carries its deadline, a timestamp in milliseconds:

```json
{"__vss":1,"value":"\"abc123\"","expires":1765200000000}
```

The same envelope is understood by [`readSmartCookie`](/docs/cookies-and-ssr) on the server, which returns `undefined` for an expired cookie, and by every package of the family.

## With other options

`ttl` combines with everything else: `version` adds a `v` to the same envelope, a migrated value is written back with its original expiry, and with [`writeDebounce`](/docs/debounce-and-flush) the deadline counts from the update itself, not from the moment the debounced write lands in storage.
