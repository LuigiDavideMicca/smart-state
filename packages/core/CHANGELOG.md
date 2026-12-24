# Changelog

## [1.1.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/core@1.0.0...@smart-state/core@1.1.0) (2026-12-24)


### Features

* a compact engine, a lite one for Nuxt, and the review's fixes ([fe9e5a7](https://github.com/LuigiDavideMicca/smart-state/commit/fe9e5a7bfb1c5d678c42db46805137aef920c0be))
* smart-state 1.1 ([dca59dd](https://github.com/LuigiDavideMicca/smart-state/commit/dca59ddb3e8b0d2ce713acd89ce76f28827e61a3))
* the 1.1 engine: lite entries, URL storage, history, compression, selectors everywhere, and every fix from the 1.0 study ([affb22a](https://github.com/LuigiDavideMicca/smart-state/commit/affb22ad93e65f693e4141160ac31e1eed7e6635))


### Bug Fixes

* what a second review of the engine found, each with its test ([0b77485](https://github.com/LuigiDavideMicca/smart-state/commit/0b774854106d31bb3e497989034a7168b5db7db8))

## [1.0.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/core@0.5.0...@smart-state/core@1.0.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **vue:** one engine — useState binds to the core store
* **core:** async storage, serializers, schema and migrate, with a public hydration API
* **core:** plumbing moves to @smart-state/core/internal

### Features

* async storage, partialize, serializers, encryption and devtools in every adapter ([82f0858](https://github.com/LuigiDavideMicca/smart-state/commit/82f085885ceaa0ceac16e40aeebf495c071348f7))
* **core:** async storage, serializers, schema and migrate, with a public hydration API ([edafb71](https://github.com/LuigiDavideMicca/smart-state/commit/edafb71c00b1e4de1bd93325c11b3c642fad3522))
* **core:** connectDevtools for the Redux DevTools extension ([37c3bc2](https://github.com/LuigiDavideMicca/smart-state/commit/37c3bc213ef8587cbd188dd5076ff47690327c7c))
* **core:** encrypted serializer (AES-GCM, WebCrypto) ([d8ff216](https://github.com/LuigiDavideMicca/smart-state/commit/d8ff216f0bbe6773d4ba8f8f5bd5e36f3ea40ab5))
* **core:** indexedDBStorage, synced across tabs ([00cd7d5](https://github.com/LuigiDavideMicca/smart-state/commit/00cd7d589472c68f078f56f48baf373787f01176))
* **core:** partialize, and richJson for Date, Map, Set and friends ([6442ade](https://github.com/LuigiDavideMicca/smart-state/commit/6442ade654474f57e1f7ff68a5d7fe26b6f25080))
* **core:** plumbing moves to @smart-state/core/internal ([63fb58a](https://github.com/LuigiDavideMicca/smart-state/commit/63fb58a1e7030ebb629a7fa26e92f590e4359e70))
* **react:** useSmartHydrated; a render that never commits registers nothing ([96c9e17](https://github.com/LuigiDavideMicca/smart-state/commit/96c9e1733a94b4c5ddadeaad5bda14e68a421395))


### Bug Fixes

* **core:** freed keys no longer pile up in memory ([792ee8d](https://github.com/LuigiDavideMicca/smart-state/commit/792ee8db63829e3fec8caa957e5fce24aebf0078))
* **svelte:** reads without subscribers decode once, debounce applies, hydration is safe ([468799a](https://github.com/LuigiDavideMicca/smart-state/commit/468799afe3a60b5bde92bc437399ace4ffa3f0fe))
* what the final review of 1.0 found ([92f8e20](https://github.com/LuigiDavideMicca/smart-state/commit/92f8e2038cf49af5f3d48e30d0c0494ba1bdf65a))


### Code Refactoring

* **vue:** one engine — useState binds to the core store ([c502d10](https://github.com/LuigiDavideMicca/smart-state/commit/c502d103afec39739ade1b529da6b934d7be73a6))

## [0.5.0](https://github.com/LuigiDavideMicca/smart-state/releases/tag/%40smart-state%2Fcore%400.5.0) (2026-12-08)


### Features

* **core:** @smart-state/core, the framework-free engine of the family ([31b4915](https://github.com/LuigiDavideMicca/smart-state/commit/31b4915a98168353b150264a5dc7c630cb633669))
* **core:** createSmartState stays alive until destroy() ([2174f75](https://github.com/LuigiDavideMicca/smart-state/commit/2174f7546d18c8611e25d2db2992e40eea997ec1))
