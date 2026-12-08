`ttl` is how many milliseconds a persisted value stays fresh. Past it, the value is gone: from memory, from every open tab, and from storage.

```tsx
// a session that expires on its own after 15 minutes without a write
const [token, setToken] = useSmartState('', {
  persist: true,
  storageKey: 'token',
  ttl: 15 * 60 * 1000
})
```

## Counted from the last write

The clock starts at the last *write*: every update renews it, reading doesn't. It is a sliding expiry on writes, not an absolute deadline from the first one. A value the user keeps changing stays; a value left alone expires.

## What expiry does

- **In memory, on time.** When the time runs out, the state falls back to the initial value in every open tab, and the components using it re-render. There is no need to reload for an expired value to disappear.
- **In storage, on the next read.** An expired entry is deleted from storage the next time it is read, and that read gets the initial value.

A `ttl` longer than the 24.8 days `setTimeout` can wait in one go is handled too: an open tab still resets on time.

## In storage

A value with a `ttl` is written in an envelope that carries its deadline, a timestamp in milliseconds:

```json
{"__vss":1,"value":"\"abc123\"","expires":1765200000000}
```

The same envelope is understood by [`readSmartCookie`](/docs/cookies-and-ssr) on the server, which returns `undefined` for an expired cookie, and by `vue-smart-state` and `nuxt-smart-state`.

## With other options

`ttl` combines with everything else: `version` adds a `v` to the same envelope, a migrated value is written back with its original expiry, and with [`writeDebounce`](/docs/debounce-and-flush) the deadline counts from the update itself, not from the moment the debounced write lands in storage.
