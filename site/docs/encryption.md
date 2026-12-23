---
title: Encryption
description: AES-GCM over WebCrypto as a serializer, and what it does and does not protect.
group: Features
order: 130
---

`encrypted()`, from `@smart-state/core/crypto`, is a serializer that seals the stored value with AES-GCM, through WebCrypto. About 0.6 kB.

```ts check
import { createSmartState } from '@smart-state/core'
import { deriveKey, encrypted } from '@smart-state/core/crypto'

export const notes = createSmartState('', {
  persist: true,
  storageKey: 'notes',
  serializer: encrypted({ key: () => deriveKey('a passphrase the user typed', 'notes-v1') })
})
```

- `key` is a `CryptoKey`, or a function resolving to one (called once, when first needed).
- `deriveKey(passphrase, salt)` makes one with PBKDF2 (SHA-256, 310,000 iterations).
- Each write uses a fresh 12-byte IV; the stored string is `enc1:` followed by base64.
- A value sealed with another key cannot be read: the state falls back to its initial value and `onError(error, 'read')` is called.
- `encrypted({ key, serializer: richJson })` encrypts what another serializer wrote.

## What it protects

Data at rest: a storage dump, a shared machine, a backup, an extension that reads storage. It does not protect against script running on the page (cross-site scripting): that script can use the same key the app uses. See [security](/docs/security).

WebCrypto needs a secure context: HTTPS, or `localhost`.
