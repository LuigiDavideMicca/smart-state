// React-free code shared by the client entry (`smart-state`) and the server
// entry (`smart-state/server`). Each entry bundles its own copy: nothing here
// keeps module-level state, so two copies behave exactly like one.

export interface Serializer<T> {
  read: (raw: string) => T
  write: (value: T) => string
}

/** Minimal synchronous storage contract; `localStorage`-compatible. */
export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export type StandardSchemaResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<{ readonly message: string }> }

/** Minimal Standard Schema v1 interface (standardschema.dev), vendored to stay dependency-free. */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown
    ) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>
  }
}

/** Options that shape how a persisted value is decoded; shared by the hook and `readSmartCookie`. */
export interface DecodeOptions<T> {
  /** Custom (de)serialization; defaults to JSON (so NaN, Date, Map, Set… need one). */
  serializer?: Serializer<T>
  /** Validate untrusted data from storage or other tabs: return the value or throw. */
  parse?: (value: unknown) => T
  /**
   * Standard Schema (zod 4, valibot, arktype…) run on hydration and cross-tab
   * data; invalid values fall back to the initial value. Wins over `parse`.
   * Sync schemas only: async validation is rejected at runtime.
   */
  schema?: StandardSchemaV1<unknown, T>
  /** Schema version of the persisted value. Bump it when the shape changes. */
  version?: number
  /**
   * Upgrade values persisted with an older version; return undefined to discard
   * them. A value with a newer version is never passed here: the initial value
   * is used, `onError` is called and storage keeps it until the next write.
   */
  migrate?: (value: unknown, fromVersion: number) => T | undefined
}

/** Same persisted envelope as vue-smart-state: state is shareable across frameworks. */
export interface Envelope {
  __vss: 1
  value: string
  expires?: number
  v?: number
}

const isEnvelope = (parsed: unknown): parsed is Envelope =>
  typeof parsed === 'object' &&
  parsed !== null &&
  (parsed as { __vss?: unknown }).__vss === 1 &&
  typeof (parsed as { value?: unknown }).value === 'string'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const json: Serializer<any> = { read: (raw) => JSON.parse(raw) as unknown, write: (value) => JSON.stringify(value) }

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const proto: unknown = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * `null`: expired envelope; `undefined`: discarded by version/migrate. Throws on
 * invalid data. `migrated`: `migrate` upgraded it, so storage holds an old shape.
 */
export function decode<T>(
  raw: string,
  options: DecodeOptions<T> & { mergeDefaults?: boolean | ((stored: T, defaults: T) => T) },
  initial?: T
): { value: T; expires: number | undefined; migrated: boolean } | null | undefined {
  let payload = raw
  let fromVersion = 0
  let expires: number | undefined
  let value: unknown
  let migrated = false
  // A plain JSON value is parsed once: the envelope probe doubles as the read.
  let parsed = false
  try {
    value = JSON.parse(raw)
    parsed = true
    if (isEnvelope(value)) {
      expires = value.expires
      if (expires !== undefined && Date.now() > expires) return null
      payload = value.value
      fromVersion = value.v ?? 0
      parsed = false
    }
  } catch {
    // plain legacy value: fall through with version 0
  }
  if (!parsed || options.serializer) value = (options.serializer ?? json).read(payload)
  const { version, schema, migrate, parse, mergeDefaults: merge } = options
  if (version !== undefined && fromVersion !== version) {
    // Written by a newer release (then rolled back): never downgrade it.
    if (fromVersion > version) throw new Error(`stored value has version ${fromVersion}, newer than ${version}`)
    if (!migrate) return undefined
    value = migrate(value, fromVersion)
    if (value === undefined) return undefined
    migrated = true
  }
  if (schema) {
    const result = schema['~standard'].validate(value)
    if (result instanceof Promise) {
      console.error('[smart-state] async schema validation is not supported; using the initial value')
      return undefined
    }
    if (result.issues) {
      throw new Error(`schema rejected stored value: ${result.issues.map((issue) => issue.message).join('; ')}`)
    }
    value = result.value
  } else if (parse) {
    value = parse(value)
  }
  if (merge !== undefined && merge !== false && isPlainObject(value) && isPlainObject(initial)) {
    value = merge === true ? { ...initial, ...value } : merge(value as T, initial as T)
  }
  return { value: value as T, expires, migrated }
}

export interface CookieStorageOptions {
  /** Days until the cookie expires. Default: 365. */
  days?: number
  /** Cookie path. Default: `/`. */
  path?: string
  /** Cookie domain, e.g. `.example.com` to share it with subdomains. Default: the current host. */
  domain?: string
  /** SameSite attribute. Default: `lax`. */
  sameSite?: 'lax' | 'strict' | 'none'
  /** Secure attribute. Default: true when `sameSite` is `none`. */
  secure?: boolean
}

const COOKIE_LIMIT = 4096

const cookieValue = (cookies: string, key: string): string | null => {
  const prefix = `${encodeURIComponent(key)}=`
  for (const part of cookies.split(';')) {
    const cookie = part.trim()
    if (cookie.startsWith(prefix)) {
      try {
        return decodeURIComponent(cookie.slice(prefix.length))
      } catch {
        return null
      }
    }
  }
  return null
}

/**
 * A `StorageLike` over `document.cookie`, so the server can read the value too
 * (see `readSmartCookie`). SSR-safe: without a `document`, reads return null
 * and writes no-op. Values over the 4 KB cookie limit throw, so `onError` fires.
 */
export function cookieStorage(options: CookieStorageOptions = {}): StorageLike {
  const { days = 365, path = '/', domain, sameSite = 'lax', secure = sameSite === 'none' } = options
  const write = (key: string, value: string, expires: Date): void => {
    if (typeof document === 'undefined') return
    const pair = `${encodeURIComponent(key)}=${encodeURIComponent(value)}`
    if (pair.length > COOKIE_LIMIT) {
      throw new Error(`cookie "${key}" exceeds ${COOKIE_LIMIT} bytes`)
    }
    document.cookie =
      `${pair}; expires=${expires.toUTCString()}; path=${path}` +
      `${domain ? `; domain=${domain}` : ''}; samesite=${sameSite}${secure ? '; secure' : ''}`
  }
  return {
    getItem: (key) => (typeof document === 'undefined' ? null : cookieValue(document.cookie, key)),
    setItem: (key, value) => write(key, value, new Date(Date.now() + days * 86_400_000)),
    removeItem: (key) => write(key, '', new Date(0))
  }
}

/** Untyped-key implementation of `readSmartCookie`; each entry exports it with the typed overloads. */
export function readCookie<T>(
  cookieHeader: string | null | undefined,
  storageKey: string,
  options: DecodeOptions<T> = {}
): T | undefined {
  const raw = cookieHeader ? cookieValue(cookieHeader, storageKey) : null
  if (raw === null) return undefined
  try {
    return decode(raw, options)?.value
  } catch {
    return undefined
  }
}
