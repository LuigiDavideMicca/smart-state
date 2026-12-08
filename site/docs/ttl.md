`ttl` is the number of milliseconds a persisted value stays fresh. Past it, the state goes back to its initial value.

```ts
const [token, setToken] = useState('', {
  persist: true,
  storageKey: 'auth-token',
  ttl: 15 * 60 * 1000 // 15 minutes
})
```

## Counted from the last write

The TTL is sliding: every write renews it. Without a `ttl`, a value whose stored form matches what storage already holds is not written again; with one it is, because that write is what renews the expiry. (Assigning a ref the very value it already holds is no change at all in Vue, and writes nothing.) The deadline is stored as an absolute time, in the envelope's `expires` field, so every tab reads the same one.

```json
{ "__vss": 1, "value": "\"eyJhbGciOi…\"", "expires": 1765200900000 }
```

## On time, in every open tab

An expired value is not only refused on the next load. Each open instance keeps a timer for the deadline it knows of, and when it passes:

- the state goes back to the initial value, on screen, without a reload;
- the expired entry is deleted from storage, so a stale token is neither shown nor left behind for anyone to read.

Before it lets go, the instance reads storage once more: if another tab or another instance renewed the value in the meantime, the renewal is picked up and the timer moves to the new deadline instead.

A value that expired while no tab was open is treated the same way on the next load: the state starts from the initial value, and the entry is removed.

## Long TTLs

A browser timer fires at once when asked to wait longer than about 24.8 days. A longer `ttl` is waited for in steps, so a 90-day value expires after 90 days, not right away.

## With other options

- [Migrations](/docs/validation-and-migrations#versioned-migrations): a value migrated on load keeps its original expiry; migrating it does not renew it.
- [Cookies](/docs/cookies-and-ssr): the TTL works the same on `cookieStorage()`, and `readSmartCookie` returns `undefined` for an expired value, so the server never renders one.
- [Cross-tab sync](/docs/cross-tab-sync): a value arriving from another tab carries its expiry, and the timer follows it.

You can see it at work in the [TTL demo](/#demo-ttl) on the home page.
