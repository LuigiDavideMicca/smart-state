// `smart-state/server`: the React-free part of the package, built without the
// 'use client' directive, so a Server Component can import it and call it.
// Its types come from the root entry: augmenting `SmartStateRegistry` in
// `declare module 'smart-state'` types `readSmartCookie` here too.
import type { cookieStorage as CookieStorage, readSmartCookie as ReadSmartCookie } from 'smart-state'
import { cookieStorage as cookieStorageImpl, readCookie } from './core'

export type {
  CookieStorageOptions,
  DecodeOptions,
  Serializer,
  SmartStateRegistry,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from 'smart-state'

/**
 * Read a value written by `cookieStorage` on the server, from a raw `Cookie`
 * request header. Understands the ttl/version envelope and runs the same
 * `serializer`/`version`/`migrate`/`schema`/`parse` pipeline as the hook.
 * Returns undefined when the cookie is missing, expired or invalid.
 */
export const readSmartCookie: typeof ReadSmartCookie = readCookie

/**
 * A `StorageLike` over `document.cookie`, so the server can read the value too
 * (see `readSmartCookie`). On the server reads return null and writes no-op:
 * useful to build options shared by server and client code.
 */
export const cookieStorage: typeof CookieStorage = cookieStorageImpl
