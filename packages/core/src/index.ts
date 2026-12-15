// @smart-state/core: the framework-free heart of the smart-state family.
// Its public API, covered by semver; what the adapters need beyond it is in
// ./internal.
// No framework imports and no 'use client': safe on the server, where every
// store is a plain in-memory value and nothing touches storage.
import { readCookie, readCookieAsync } from './cookie'
import type { DecodeOptions } from './envelope'
import type { RegistryKey, SmartStateRegistry } from './store'

export {
  createSmartState,
  getSmartState,
  setSmartState,
  resetSmartState,
  clearSmartState,
  subscribeSmartState,
  isClient
} from './store'
export type {
  ErrorContext,
  EphemeralOptions,
  PersistOptions,
  RegistryKey,
  SetSmartState,
  SmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry
} from './store'
export { cookieStorage, COOKIE_LIMIT } from './cookie'
export type { CookieStorageOptions } from './cookie'
export { json } from './envelope'
export type {
  AsyncStorageLike,
  DecodeOptions,
  MaybePromise,
  Serializer,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from './envelope'

/**
 * Read a value written by `cookieStorage` on the server, from a raw `Cookie`
 * request header. Understands the ttl/version envelope and runs the same
 * `serializer`/`version`/`migrate`/`schema`/`parse` pipeline as the stores.
 * Returns undefined when the cookie is missing, expired or invalid.
 */
export function readSmartCookie<K extends RegistryKey>(
  cookieHeader: string | null | undefined,
  storageKey: K,
  options?: DecodeOptions<SmartStateRegistry[K]>
): SmartStateRegistry[K] | undefined
export function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>
): T | undefined
export function readSmartCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): T | undefined {
  return readCookie(cookieHeader, storageKey, options)
}

/**
 * `readSmartCookie` for a key whose serializer, `migrate` or schema is async:
 * resolves to the value (or undefined when missing, expired or invalid).
 */
export function readSmartCookieAsync<K extends RegistryKey>(
  cookieHeader: string | null | undefined,
  storageKey: K,
  options?: DecodeOptions<SmartStateRegistry[K]>
): Promise<SmartStateRegistry[K] | undefined>
export function readSmartCookieAsync<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options?: DecodeOptions<T>
): Promise<T | undefined>
export function readSmartCookieAsync<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): Promise<T | undefined> {
  return readCookieAsync(cookieHeader, storageKey, options)
}
