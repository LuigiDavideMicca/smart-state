# Changelog

## [1.1.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/nuxt@1.0.0...@smart-state/nuxt@1.1.0) (2026-12-24)


### Features

* a compact engine, a lite one for Nuxt, and the review's fixes ([fe9e5a7](https://github.com/LuigiDavideMicca/smart-state/commit/fe9e5a7bfb1c5d678c42db46805137aef920c0be))
* smart-state 1.1 ([dca59dd](https://github.com/LuigiDavideMicca/smart-state/commit/dca59ddb3e8b0d2ce713acd89ce76f28827e61a3))
* the 1.1 engine: lite entries, URL storage, history, compression, selectors everywhere, and every fix from the 1.0 study ([affb22a](https://github.com/LuigiDavideMicca/smart-state/commit/affb22ad93e65f693e4141160ac31e1eed7e6635))

## [1.0.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/nuxt@0.5.0...@smart-state/nuxt@1.0.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **vue:** one engine — useState binds to the core store
* **core:** async storage, serializers, schema and migrate, with a public hydration API
* **core:** plumbing moves to @smart-state/core/internal

### Features

* **core:** async storage, serializers, schema and migrate, with a public hydration API ([edafb71](https://github.com/LuigiDavideMicca/smart-state/commit/edafb71c00b1e4de1bd93325c11b3c642fad3522))
* **core:** plumbing moves to @smart-state/core/internal ([63fb58a](https://github.com/LuigiDavideMicca/smart-state/commit/63fb58a1e7030ebb629a7fa26e92f590e4359e70))


### Bug Fixes

* **nuxt:** one state per storage and key; nuxt in conformance ([69afcb6](https://github.com/LuigiDavideMicca/smart-state/commit/69afcb648b4eaa8035c985210d1a814cab3dd4ee))


### Code Refactoring

* **vue:** one engine — useState binds to the core store ([c502d10](https://github.com/LuigiDavideMicca/smart-state/commit/c502d103afec39739ade1b529da6b934d7be73a6))

## [0.5.0](https://github.com/LuigiDavideMicca/smart-state/compare/@smart-state/nuxt@0.4.0...@smart-state/nuxt@0.5.0) (2026-12-08)


### ⚠ BREAKING CHANGES

* **nuxt:** the module is named @smart-state/nuxt; nuxt-smart-state 0.5.0 re-exports it.

### Features

* **core:** createSmartState stays alive until destroy() ([2174f75](https://github.com/LuigiDavideMicca/smart-state/commit/2174f7546d18c8611e25d2db2992e40eea997ec1))
* **nuxt:** @smart-state/nuxt, on @smart-state/vue ([54c95b3](https://github.com/LuigiDavideMicca/smart-state/commit/54c95b35e30eace300fd84f7d3d3fc6d06463250))

## [0.4.0](https://github.com/LuigiDavideMicca/nuxt-smart-state/compare/v0.3.0...v0.4.0) (2026-12-07)


### Features

* app-wide defaults for useSmartState and useCookieStorage in nuxt.config, under smartState ([e04dbda](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/e04dbdae85aa1ed5b24cf15fde20e0985b9f1097))
* useCookieStorage takes a domain, and a value over the cookie limit is reported on the server too ([5bdb421](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/5bdb4211a6c4d5c6ac76f882566661589b7e7982))
* useCookieStorage works on Nitro 3 (h3 v2) as well as Nitro 2, and the module no longer depends on h3 ([30bbcf5](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/30bbcf57264ed996d850483abae37016b198f02c))


### Bug Fixes

* a payload value the schema rejects is reported to onError, as vue-smart-state does for stored values ([95ff0ce](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/95ff0ce8c8f481581c5b3c9f81be41599b4bc095))
* a value set to undefined on the server survives a later useSmartState call for the same key ([65335d7](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/65335d7a2072d73aa8085dc03b0b915c3430e9c4))
* clear() on the server after setting undefined no longer renders undefined on the client ([b5f2137](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/b5f2137a9e155f83999bdea85f8c15d287a2be1b))
* hydrate: 'mounted' with a server value no longer logs a spurious set-during-setup warning ([4accf37](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/4accf377aa74a2e8ffdedfa7926a37580280b8d5))
* states under dynamic keys are freed when released instead of living until the app unmounts ([714eec0](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/714eec03699f57c846de209c8b692aafb82959ea))


### Performance Improvements

* the server appends a new Set-Cookie without re-reading every cookie already in the response ([4e57946](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/4e57946a598db077f4f4c243deb1eebc29a7e067))
* the server parses the Cookie header once per request instead of once per read ([b4fff4e](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/b4fff4ea1772c14c16a1f785b6e027c1accc23c0))
* the server reads each key's storage once per request and adds no unset marker to the payload unless needed ([965e70d](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/965e70d80cc35b8dc183c9639aaf46fd3c253772))
* the server sends no Set-Cookie for a value the request already carries ([cd4065d](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/cd4065db217a4b80760ff965243ccdb0993552cb))

## [0.3.0](https://github.com/LuigiDavideMicca/nuxt-smart-state/compare/v0.2.0...v0.3.0) (2026-11-11)


### ⚠ BREAKING CHANGES

* reset() and clear() return to the initial value, not the server's; with localStorage or sessionStorage the stored value arrives after mount on server-rendered pages; calls with one key share one state and the first call's options; server-side sets persist (Set-Cookie); useCookieStorage() encodes cookie names; requires Nuxt 3.15 or later with nuxt as a peer dependency; the smartState config key is gone.

### Features

* hydration without mismatch, server writes that persist, and state shared per key ([4ff7461](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/4ff7461ffee6b6b48f7e7bd088a0f5d7fcaedd75))

## [0.2.0](https://github.com/LuigiDavideMicca/nuxt-smart-state/compare/v0.1.0...v0.2.0) (2026-07-28)


### Features

* adopt vue-smart-state 0.2 with ssr storage reads and payload validation ([dedf151](https://github.com/LuigiDavideMicca/nuxt-smart-state/commit/dedf151633b1effe8b499b3e7693b216e6039db1))
