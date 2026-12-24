# Changelog

## [1.1.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/react@1.0.0...@smart-state/react@1.1.0) (2026-12-24)


### Features

* a compact engine, a lite one for Nuxt, and the review's fixes ([fe9e5a7](https://github.com/LuigiDavideMicca/smart-state/commit/fe9e5a7bfb1c5d678c42db46805137aef920c0be))
* smart-state 1.1 ([dca59dd](https://github.com/LuigiDavideMicca/smart-state/commit/dca59ddb3e8b0d2ce713acd89ce76f28827e61a3))
* the 1.1 engine: lite entries, URL storage, history, compression, selectors everywhere, and every fix from the 1.0 study ([affb22a](https://github.com/LuigiDavideMicca/smart-state/commit/affb22ad93e65f693e4141160ac31e1eed7e6635))

## [1.0.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/react@0.5.0...@smart-state/react@1.0.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **vue:** one engine — useState binds to the core store
* **core:** async storage, serializers, schema and migrate, with a public hydration API
* **core:** plumbing moves to @smart-state/core/internal

### Features

* async storage, partialize, serializers, encryption and devtools in every adapter ([82f0858](https://github.com/LuigiDavideMicca/smart-state/commit/82f085885ceaa0ceac16e40aeebf495c071348f7))
* **core:** async storage, serializers, schema and migrate, with a public hydration API ([edafb71](https://github.com/LuigiDavideMicca/smart-state/commit/edafb71c00b1e4de1bd93325c11b3c642fad3522))
* **core:** plumbing moves to @smart-state/core/internal ([63fb58a](https://github.com/LuigiDavideMicca/smart-state/commit/63fb58a1e7030ebb629a7fa26e92f590e4359e70))
* **react:** useSmartHydrated; a render that never commits registers nothing ([96c9e17](https://github.com/LuigiDavideMicca/smart-state/commit/96c9e1733a94b4c5ddadeaad5bda14e68a421395))


### Bug Fixes

* what the final review of 1.0 found ([92f8e20](https://github.com/LuigiDavideMicca/smart-state/commit/92f8e2038cf49af5f3d48e30d0c0494ba1bdf65a))


### Code Refactoring

* **vue:** one engine — useState binds to the core store ([c502d10](https://github.com/LuigiDavideMicca/smart-state/commit/c502d103afec39739ade1b529da6b934d7be73a6))

## [0.5.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/react@0.4.1...@smart-state/react@0.5.0) (2026-12-08)


### ⚠ BREAKING CHANGES

* **react:** the package is named @smart-state/react; smart-state 0.5.0 re-exports it.

### Features

* **react:** @smart-state/react, a thin binding over @smart-state/core ([369f74f](https://github.com/LuigiDavideMicca/smart-state/commit/369f74ff8e958b7c96d8a48b427759de2116ec47))

## [0.4.1](https://github.com/LuigiDavideMicca/smart-state/compare/v0.4.0...v0.4.1) (2026-12-08)


### Bug Fixes

* readSmartCookie can be called from Server Components, imported from smart-state/server ([87d63c0](https://github.com/LuigiDavideMicca/smart-state/commit/87d63c0ea657bf8100aa349470a60b4822758724))

## [0.4.0](https://github.com/LuigiDavideMicca/smart-state/compare/v0.3.0...v0.4.0) (2026-12-07)


### Features

* flush() writes a pending debounced value now, and unmounting the last component flushes it too ([c5f1c9d](https://github.com/LuigiDavideMicca/smart-state/commit/c5f1c9da874332ce9f18618e13e4e55b22b18b88))
* resetSmartState and clearSmartState reset or clear a keyed state from outside React ([3eaedd1](https://github.com/LuigiDavideMicca/smart-state/commit/3eaedd12866f3f4f85df0052054ba2a61df6067c))


### Bug Fixes

* a migrated value is written back with the new version, so it is not migrated again on every load ([02152ef](https://github.com/LuigiDavideMicca/smart-state/commit/02152ef1ded323a82acc4c2f744c92c8e6dd3008))
* a pending debounced write no longer brings back a value another tab cleared or replaced ([5897877](https://github.com/LuigiDavideMicca/smart-state/commit/5897877b2af02e81ee8a5e3dbd87082b8edf9bdc))
* a sessionStorage state no longer hears broadcast messages from a localStorage state on the same key ([f9bb4e4](https://github.com/LuigiDavideMicca/smart-state/commit/f9bb4e4c32f872f4c8d5c9f7db9c7a9ee3a0f59f))
* a stored value with a newer version than the app is no longer passed to migrate, and stays in storage until the next write ([46647f4](https://github.com/LuigiDavideMicca/smart-state/commit/46647f4b252b6e006118dbe2bef2cf90c4f590c9))
* a ttl longer than 24.8 days resets an open tab on time too ([ba21f08](https://github.com/LuigiDavideMicca/smart-state/commit/ba21f08178f473be318fa290e8cc7b7fbda13306))
* a value received from another tab over a sessionStorage broadcast channel survives a reload ([4da4461](https://github.com/LuigiDavideMicca/smart-state/commit/4da446178aea2fa420478fd3261e7bd2edba5a5f))
* keyed stores are freed from memory once no component or listener uses them, so ever-changing keys no longer pile up ([15b7d17](https://github.com/LuigiDavideMicca/smart-state/commit/15b7d1780d267315d986609ea0f744a109217274))
* options that change on a re-render take effect, syncTabs included ([990a3a0](https://github.com/LuigiDavideMicca/smart-state/commit/990a3a020fb4c11e53a6876d2fc4b0e8cc1d57e8))


### Performance Improvements

* a debounced keystroke no longer clears and re-arms the write timer ([0a8eb4e](https://github.com/LuigiDavideMicca/smart-state/commit/0a8eb4e01fabed34f4fdc1d08e70110e3cad2ab5))
* a stored plain JSON value is parsed once on read, not twice ([ab6ecf1](https://github.com/LuigiDavideMicca/smart-state/commit/ab6ecf1a9a7ac3cf6798c03f94482993d87122e3))
* a write with ttl no longer clears and re-arms the expiry timer every time ([4ec9112](https://github.com/LuigiDavideMicca/smart-state/commit/4ec91122311a067036bec359ab00b71db632c11e))

## [0.3.0](https://github.com/LuigiDavideMicca/smart-state/compare/v0.2.1...v0.3.0) (2026-11-11)


### ⚠ BREAKING CHANGES

* on the server, keyed state is per component and getSmartState/setSmartState do nothing; an expired ttl resets the state while the tab is open; setState(undefined) removes the entry; the same key on a different storage is a separate store; subscribeSmartState listeners only run when the value changes; useSmartSelector uses the latest selector.

### Features

* per-request state on the server, the stored value on the first render, and the sync bugs fixed ([f7c9900](https://github.com/LuigiDavideMicca/smart-state/commit/f7c9900429bfdecb4ffab73242ea4d5686d3801b))


### Bug Fixes

* a selector never sees server state, not even in the same tick ([fa0ef8e](https://github.com/LuigiDavideMicca/smart-state/commit/fa0ef8e805c084bcc2ec36d637cb09fadcaa7cc4))

## [0.2.1](https://github.com/LuigiDavideMicca/smart-state/compare/v0.2.0...v0.2.1) (2026-07-28)


### Bug Fixes

* **ci:** upgrade npm for the oidc token exchange ([6ce26dd](https://github.com/LuigiDavideMicca/smart-state/commit/6ce26dd2c385111784b032af81b7a21f5a64badc))

## [0.2.0](https://github.com/LuigiDavideMicca/smart-state/compare/smart-state-v0.1.0...smart-state-v0.2.0) (2026-07-28)


### Features

* accept standard schema validators ([2edb5c0](https://github.com/LuigiDavideMicca/smart-state/commit/2edb5c0cbda60391ac04a59186bd082d8cfade44))
* add custom storage and a cookie adapter ([758def7](https://github.com/LuigiDavideMicca/smart-state/commit/758def7ed9128d2b35489bf592ff2f0f372360fa))
* merge stored objects with defaults ([899832a](https://github.com/LuigiDavideMicca/smart-state/commit/899832aa34eebcfc750bc5bfa57622e98a367a78))
* sync tabs over a broadcast channel ([435e4c6](https://github.com/LuigiDavideMicca/smart-state/commit/435e4c633dd6bd252d1777360d7c85573ebed3b2))
