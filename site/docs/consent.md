---
title: Pause and cookie consent
description: "Hold every write until the visitor agrees, resume, and delete what was stored: pauseSmartStates, resumeSmartStates and clearSmartStates."
group: Features
order: 145
---

Some sites must not write to a visitor's device until the visitor agrees. `pauseSmartStates()` holds the storage writes of every state on the page. The states keep working in memory.

```ts check
import { clearSmartStates, pauseSmartStates, resumeSmartStates } from '@smart-state/core'

declare const consentGiven: boolean

// at startup, before any state is set
if (!consentGiven) pauseSmartStates()

export function onAccept() {
  resumeSmartStates() // writes what changed in the meantime
}

export function onRefuse() {
  clearSmartStates() // deletes what earlier visits stored; the pause goes on
}
```

- **It covers the whole page**: every key, every framework, states made later included.
- **It holds writes, not reads.** A value stored on an earlier visit is still read.
- **Removals go through.** `clear()` on a paused page deletes the stored entry at once: that is what a visitor who refuses asks for.
- Writes that were already waiting (debounced ones) go out before the pause begins. Pause at startup and there are none. On an async storage, a second write queued behind one still under way is held. And if you clear a state while a write is under way and then set it again, the old entry stays until `resumeSmartStates()`. Pause before setting anything and neither can happen.
- On the server both functions do nothing. With Nuxt, `useCookieStorage()` still answers a write made during rendering with `Set-Cookie`: do not set states on the server before consent.
- The choice itself has to be remembered somewhere, and a paused page does not write it. Resume first, or store it with your consent tool.

This holds what smart-state writes. It is a building block, not a consent banner, and it does not know about other scripts.

## Deleting what was stored

`clearSmartStates()` removes the entry of every state this page knows and puts those states back to their initial values: use it for a "delete my data" button, or a logout. Pass a function to choose by key:

```ts check
import { clearSmartStates, smartStateKeys } from '@smart-state/core'

console.log(smartStateKeys()) // ['theme', 'user:cart', 'user:draft']
clearSmartStates((key) => key.startsWith('user:'))
```

It does not know about a key that no code on this page has used. With a [`prefix`](/docs/app-settings#a-prefix-for-every-key), `clearSmartStates` also finds the entries of `localStorage` and `sessionStorage` that carry the prefix, whether or not this page used them.
