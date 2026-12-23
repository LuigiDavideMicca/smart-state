---
title: Security
description: What not to persist, storage as untrusted input, and what encryption protects.
group: Reference
order: 180
---

Browser storage is not a safe. Anything a state persists can be read by any script running on the page and by anyone with access to the device.

## What not to persist

- **Secrets**: passwords, API keys, refresh tokens. Keep them in `HttpOnly` cookies set by your server, which page scripts cannot read.
- **Personal data you do not need on the client.**

`cookieStorage()` writes cookies through `document.cookie`, so they are never `HttpOnly`: the server can read them, and so can every script on the page.

## Storage is untrusted input

What comes back from storage, or from another tab, may have been written by an older release, by another app on the same origin, or by hand in the devtools. Give persisted states a `schema` (or `parse`), so a value of the wrong shape falls back to the initial value instead of reaching your components. See [validation and migrations](/docs/validation-and-migrations).

## Encryption

[`encrypted()`](/docs/encryption) protects data at rest: a storage dump, a shared machine, a backup. It does not protect against cross-site scripting: a script running on the page can use the same key your app uses.

## Reporting a vulnerability

Report it privately through the repository's [security advisories](https://github.com/LuigiDavideMicca/smart-state/security/advisories/new), not in a public issue.
