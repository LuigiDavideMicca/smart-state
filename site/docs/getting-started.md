`smart-state` is one hook, `useSmartState`, that starts out as `useState` and grows the things real apps end up writing by hand: persistence, state shared by key, cross-tab sync, expiry, migrations, validation, debounced writes and a cookie that the server can read. No provider, no store to create, zero dependencies, about 3.5 kB min+gzip.

## Install

```bash
npm install smart-state
# or: pnpm add / bun add / yarn add
```

It needs React `>= 18` as a peer dependency, and nothing else.

## Your first state

```tsx
import { useSmartState } from 'smart-state'

function Counter() {
  const [count, setCount] = useSmartState(0)
  return <button onClick={() => setCount(c => c + 1)}>{count}</button>
}
```

Without options it behaves exactly like `useState`: same initial value, same updater functions, lazy initializer included (`useSmartState(() => expensive())`). The state is local to the component.

## What it returns

A three-element tuple:

```tsx
const [value, setValue, { reset, clear, flush }] = useSmartState(initial, options)
```

| | What it does |
| --- | --- |
| `value` | The current value. |
| `setValue(next)` | A value or an updater `(current) => next`, as with `useState`. |
| `reset()` | Back to the initial value (persisted too, when persistence is on). |
| `clear()` | Removes the persisted entry and goes back to the initial value. |
| `flush()` | Writes a pending [debounced](/docs/debounce-and-flush) value to storage right now; a no-op without one. |

## Make it remember

Add `persist` and a `storageKey`, and the value survives a reload:

```tsx
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  syncTabs: true
})
```

That one call restores the value on load, writes it on change, keeps other tabs in step, and, because keyed state lives in a shared store, gives **every component using `storageKey: 'theme'` the same value instantly, with no Context provider**.

`persist: true` *requires* `storageKey`, and the persistence options (`ttl`, `syncTabs`, `serializer`, `version`…) only exist next to `persist`: using them without it is a type error, not a surprise at runtime. See [TypeScript](/docs/typescript).

## Where to go next

- [Persistence and storage](/docs/persistence): keys, `localStorage` and `sessionStorage`, custom backends, serializers.
- [TTL](/docs/ttl): values that expire on their own.
- [Validation and migrations](/docs/validation-and-migrations): treat storage as untrusted input.
- [Cookies, SSR and Next.js](/docs/cookies-and-ssr): render the stored value from the first byte.
- [API reference](/docs/api): every export and every option.
