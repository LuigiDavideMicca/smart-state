---
title: Pause and cookie consent
description: "Hold every write until the visitor agrees, resume, and delete what was stored: pauseSmartStates, resumeSmartStates and clearSmartStates."
group: Features
order: 145
---

Until a visitor agrees, some sites must not write to their device. `pauseSmartStates()` holds the storage writes of every state on the page. The states keep working in memory.

```ts check
import { clearSmartStates, pauseSmartStates, resumeSmartStates } from '@smart-state/core'

declare const consentGiven: boolean

// at startup, before any state is set
if (!consentGiven) pauseSmartStates()

export function onAccept() {
  resumeSmartStates() // writes what changed in the meantime
}

export function onRefuse() {
  clearSmartStates() // every state back to its initial value, its entry marked for removal
  resumeSmartStates() // a removal is a write too: let these ones through
  pauseSmartStates()
}
```

- **It covers the whole page**: every key, every framework, states made later included.
- **It holds writes, not reads.** A value stored on an earlier visit is still read.
- **Removals are held too.** `clear()` on a paused page empties the state at once and storage only on `resumeSmartStates()`, which is why `onRefuse` above resumes for a moment.
- Writes that were already waiting (a debounced one) are written before the pause begins. Pause at startup and there are none.
- On the server both functions do nothing. With Nuxt, `useCookieStorage()` still answers a write made during rendering with `Set-Cookie`: do not set states on the server before consent.
- The choice itself has to be remembered somewhere, and a paused page does not write it. Resume first, or store it with your consent tool.

This holds what smart-state writes. It is a building block, not a consent banner, and it does not know about other scripts.

## Deleting what was stored

`clearSmartStates()` removes the entries of every state this page knows and puts them back to their initial values: a "delete my data" button, or a logout. On a paused page the removal waits, as above. Pass a function to choose by key:

```ts check
import { clearSmartStates, smartStateKeys } from '@smart-state/core'

console.log(smartStateKeys()) // ['theme', 'user:cart', 'user:draft']
clearSmartStates((key) => key.startsWith('user:'))
```

A key no code has used on this page is not known to it. With a [`prefix`](/docs/app-settings#a-prefix-for-every-key), `clearSmartStates` also finds the entries of `localStorage` and `sessionStorage` that carry the prefix, whether or not this page used them.
