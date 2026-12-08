// smart-state has moved to @smart-state/react. This package re-exports it so
// existing apps keep working; new code should import @smart-state/react.
// Named re-exports, not `export *`: React Server Components bundlers need
// the names of a client module's exports.
export {
  clearSmartState,
  cookieStorage,
  getSmartState,
  readSmartCookie,
  resetSmartState,
  setSmartState,
  subscribeSmartState,
  useSmartSelector,
  useSmartState
} from '@smart-state/react'
export type {
  CookieStorageOptions,
  DecodeOptions,
  EphemeralOptions,
  PersistOptions,
  Serializer,
  SetSmartState,
  SmartStateControls,
  SmartStateOptions,
  SmartStateRegistry,
  SmartStateReturn,
  StandardSchemaResult,
  StandardSchemaV1,
  StorageLike
} from '@smart-state/react'
