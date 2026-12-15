// Cookie storage and the server-side reader live in @smart-state/core, shared
// with every binding of the family: a cookie written from Vue reads the same
// from React, Solid, Svelte or the server.
import type {
  DecodeOptions as CoreDecodeOptions
} from '@smart-state/core'
import type { UseStateOptions } from './useState'

export {
  cookieStorage,
  readSmartCookie
} from '@smart-state/core'
export type {
  CookieStorageOptions
} from '@smart-state/core'

/** The options that turn a stored string back into a value. */
export type DecodeOptions<T> = CoreDecodeOptions<T> & Pick<UseStateOptions<T>, 'onError'>
