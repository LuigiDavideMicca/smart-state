// @smart-state/core: the framework-free heart of the smart-state family.
// No framework imports and no 'use client': safe on the server, where every
// store is a plain in-memory value and nothing touches storage.
import { readCookie } from './cookie'
import type { DecodeOptions } from './envelope'
import type { RegistryKey, SmartStateRegistry } from './store'

export {
  createSmartState,
  bindSmartState,
  getSmartState,
  setSmartState,
  resetSmartState,
  clearSmartState,
  subscribeSmartState,
  smartStore,
  localStore,
  releaseStore,
  watchSmartState,
  peekSmartState,
  persistOf,
  resolveInitial,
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
  SmartStateRegistry,
  SmartStore
} from './store'
export { cookieStorage, cookieValue, COOKIE_LIMIT } from './cookie'
export type { CookieStorageOptions } from './cookie'
export { decodeStored, encodeEnvelope, isEnvelope, json } from './envelope'
export type {
  Decoded,
  DecodeOptions,
  Envelope,
  Serializer,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from './envelope'
export { channelName, forgetPeers, joinChannel, listenToStorage, peersOf } from './tab'
export type { ChannelListener, JoinedChannel, Peer, PeerMessage } from './tab'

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
