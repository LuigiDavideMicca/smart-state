// The persisted format every smart-state adapter reads and writes. A plain
// serialized value, or, with a ttl or a version, the envelope
// `{"__vss":1,"value":"<serialized>","expires":<ms>,"v":<version>}`.
// Locked by byte-level fixtures (tests/fixtures): React, Vue, Solid, Svelte
// and vanilla stores read each other's values, in one tab or across tabs.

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

/** Options that shape how a persisted value is decoded; shared by every adapter and `readSmartCookie`. */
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

/** The persisted envelope, used when a ttl or a version is set. Plain values keep working. */
export interface Envelope {
  __vss: 1
  value: string
  expires?: number
  v?: number
}

export const isEnvelope = (parsed: unknown): parsed is Envelope =>
  typeof parsed === 'object' &&
  parsed !== null &&
  (parsed as { __vss?: unknown }).__vss === 1 &&
  typeof (parsed as { value?: unknown }).value === 'string'

/** The default serializer: JSON. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const json: Serializer<any> = {
  read: (raw) => JSON.parse(raw) as unknown,
  write: (value) => JSON.stringify(value)
}

/**
 * The stored string for a serialized value: the value itself, or an envelope
 * when an expiry or a version is given. Key order is fixed: `__vss`, `value`,
 * `expires`, `v`.
 */
export function encodeEnvelope(written: string, expires?: number, version?: number): string {
  if (expires === undefined && version === undefined) return written
  const envelope: Envelope = { __vss: 1, value: written }
  if (expires !== undefined) envelope.expires = expires
  if (version !== undefined) envelope.v = version
  return JSON.stringify(envelope)
}

/** What a stored string decodes to. */
export interface Decoded<T> {
  /** undefined: expired, outdated without a migration, or rejected */
  value: T | undefined
  /** the envelope's expiry, if any */
  expires?: number | undefined
  /** the envelope's ttl had passed: storage holds a dead entry */
  expired?: true
  /** outdated (another version) with no migration for it, or `migrate` returned undefined */
  discarded?: true
  /** `migrate` upgraded it: storage still holds the old shape */
  migrated?: true
  /** why the stored value was rejected (schema issues, a newer version): to report, not throw */
  rejected?: Error
  /** the schema is async, which is not supported: the initial value is used */
  unsupported?: Error
}

/**
 * A stored string back to a value: envelope (ttl, version), serializer,
 * migrate, then schema or parse. Throws what the serializer, `migrate` or
 * `parse` throw; schema issues and newer versions come back as `rejected`.
 */
export function decodeStored<T>(raw: string, options: DecodeOptions<T>, key: string): Decoded<T> {
  const { serializer, parse, schema, version, migrate } = options
  let payload = raw
  let fromVersion = 0
  let expires: number | undefined
  let value: unknown
  // A plain JSON value is parsed once: the envelope probe doubles as the read.
  let parsed = false
  try {
    value = JSON.parse(raw)
    parsed = true
    if (isEnvelope(value)) {
      expires = value.expires
      if (expires !== undefined && Date.now() > expires) return { value: undefined, expires, expired: true }
      payload = value.value
      fromVersion = value.v ?? 0
      parsed = false
    }
  } catch {
    // not an envelope (or not JSON at all): fall through with version 0
  }
  if (!parsed || serializer) value = (serializer ?? json).read(payload)
  let migrated = false
  if (version !== undefined && fromVersion !== version) {
    // Written by a newer release (the app was rolled back): migrate only knows
    // older shapes, and the data stays for the release that wrote it.
    if (fromVersion > version) {
      return {
        value: undefined,
        expires,
        rejected: new Error(
          `stored version ${fromVersion} of key "${key}" is newer than version ${version} — keeping the initial value`
        )
      }
    }
    if (!migrate) return { value: undefined, expires, discarded: true }
    value = migrate(value, fromVersion)
    if (value === undefined) return { value: undefined, expires, discarded: true }
    migrated = true
  }
  if (schema) {
    const result = schema['~standard'].validate(value)
    if (result instanceof Promise) {
      return {
        value: undefined,
        expires,
        unsupported: new Error(
          `async schema validation is not supported for key "${key}" — keeping the initial value`
        )
      }
    }
    if (result.issues) {
      const messages = result.issues.map((issue) => issue.message).join('; ')
      return {
        value: undefined,
        expires,
        rejected: new Error(`schema validation failed for key "${key}": ${messages}`)
      }
    }
    value = result.value
  } else if (parse) {
    value = parse(value)
  }
  return migrated ? { value: value as T, expires, migrated } : { value: value as T, expires }
}
