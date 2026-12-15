# Changelog

## [1.0.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/svelte@0.5.0...@smart-state/svelte@1.0.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **core:** async storage, serializers, schema and migrate, with a public hydration API
* **core:** plumbing moves to @smart-state/core/internal

### Features

* async storage, partialize, serializers, encryption and devtools in every adapter ([82f0858](https://github.com/LuigiDavideMicca/smart-state/commit/82f085885ceaa0ceac16e40aeebf495c071348f7))
* **core:** async storage, serializers, schema and migrate, with a public hydration API ([edafb71](https://github.com/LuigiDavideMicca/smart-state/commit/edafb71c00b1e4de1bd93325c11b3c642fad3522))
* **core:** plumbing moves to @smart-state/core/internal ([63fb58a](https://github.com/LuigiDavideMicca/smart-state/commit/63fb58a1e7030ebb629a7fa26e92f590e4359e70))


### Bug Fixes

* **svelte:** reads without subscribers decode once, debounce applies, hydration is safe ([468799a](https://github.com/LuigiDavideMicca/smart-state/commit/468799afe3a60b5bde92bc437399ace4ffa3f0fe))
* what the final review of 1.0 found ([92f8e20](https://github.com/LuigiDavideMicca/smart-state/commit/92f8e2038cf49af5f3d48e30d0c0494ba1bdf65a))

## [0.5.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/svelte@0.4.1...@smart-state/svelte@0.5.0) (2026-12-08)


### Features

* **core:** createSmartState stays alive until destroy() ([2174f75](https://github.com/LuigiDavideMicca/smart-state/commit/2174f7546d18c8611e25d2db2992e40eea997ec1))
* **svelte:** @smart-state/svelte, a reactive .current for Svelte 5 that is also a store ([27b62f4](https://github.com/LuigiDavideMicca/smart-state/commit/27b62f449c77c85d6ca47730d38cd1679cf2cbd6))
