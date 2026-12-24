---
title: Browser support
description: The browsers the packages are tested on, and what happens where a feature is missing.
group: Reference
order: 170
---

## Browsers

The last two versions of Chrome, Edge, Firefox and Safari, and Safari on iOS 16.4 and later. Every binding runs in real Chromium, Firefox and WebKit in CI: persistence across a reload, sync between tabs over the storage event and over BroadcastChannel, IndexedDB, cookies, pagehide, TTL and quota errors.

The packages are compiled to ES2020.

## When a feature is missing

| Missing | What happens |
| --- | --- |
| `BroadcastChannel` | `syncTabs: 'broadcast'` falls back to the storage event (localStorage only). |
| `localStorage` blocked (Safari with cookies off, sandboxed iframes) | The state lives in memory; `onError(error, 'read')` says why. |
| Storage full | The write fails, `persistent()` turns `false`; `onError(error, 'write')` gets the `QuotaExceededError`; the state keeps its value in memory. |
| `indexedDB` | `indexedDBStorage()` reads nothing and writes nothing. |
| `CompressionStream` | `compressed()` writes values uncompressed. |
| `crypto.subtle` (pages not served over HTTPS) | `encrypted()` fails to read and write; `onError` reports it. |

## TypeScript

TypeScript 5.9 or later: the smoke apps typecheck on TypeScript 5.9 and 6, the packages build on TypeScript 7.
