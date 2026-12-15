// `@smart-state/react/server`: the React-free part of the package, built
// without the 'use client' directive, so a Server Component can import it and
// call it. Everything here comes from @smart-state/core, the same module the
// hooks use: augmenting `SmartStateRegistry` types `readSmartCookie` here too.
export {
  cookieStorage,
  readSmartCookie
} from '@smart-state/core'
export type {
  CookieStorageOptions,
  DecodeOptions,
  Serializer,
  SmartStateRegistry,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from '@smart-state/core'
