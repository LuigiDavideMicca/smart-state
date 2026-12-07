import type { UseStateOptions } from './useState'

/** The options that turn a stored string back into a value. */
export type DecodeOptions<T> = Pick<
  UseStateOptions<T>,
  'serializer' | 'parse' | 'schema' | 'version' | 'migrate' | 'onError'
>

/** Persisted envelope used when a TTL or version is set. Plain legacy values keep working. */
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

export interface Decoded<T> {
  /** undefined: expired, outdated without a migration, or invalid */
  value: T | undefined
  /** the envelope's expiry, if any */
  expires?: number
  expired?: true
  /** the value was migrated from an older version: storage still holds the old one */
  migrated?: true
  /** why the stored value was rejected (schema issues, a newer version): to report, not throw */
  rejected?: Error
}

/**
 * A stored string back to a value: envelope (ttl, version), serializer,
 * migrate, then schema or parse. Throws what the serializer or parse throw.
 */
export const decodeStored = <T>(raw: string, options: DecodeOptions<T>, key: string): Decoded<T> => {
  const { serializer, parse, schema, version, migrate, onError } = options
  let payload = raw
  let fromVersion = 0
  let expires: number | undefined
  let value: unknown
  let parsedValue = false
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isEnvelope(parsed)) {
      expires = parsed.expires
      if (expires !== undefined && Date.now() > expires) return { value: undefined, expires, expired: true }
      payload = parsed.value
      fromVersion = parsed.v ?? 0
    } else if (!serializer) {
      // a plain JSON value is already parsed: parsing it again doubled the
      // cost of every read and every value arriving from a peer
      value = parsed
      parsedValue = true
    }
  } catch {
    // not an envelope (or not JSON at all): fall through with version 0
  }
  if (!parsedValue) value = serializer ? serializer.read(payload) : JSON.parse(payload)
  let migrated = false
  if (version !== undefined && fromVersion !== version) {
    // written by a newer release (the app was rolled back): migrate only
    // knows older shapes, and the data stays for the release that wrote it
    if (fromVersion > version) {
      return {
        value: undefined,
        expires,
        rejected: new Error(
          `stored version ${fromVersion} of key "${key}" is newer than version ${version} — keeping the initial value`
        )
      }
    }
    if (!migrate) return { value: undefined, expires }
    value = migrate(value, fromVersion)
    if (value === undefined) return { value: undefined, expires }
    migrated = true
  }
  if (schema) {
    const result = schema['~standard'].validate(value)
    if (result instanceof Promise) {
      const error = new Error(
        `async schema validation is not supported for key "${key}" — keeping the initial value`
      )
      if (onError) onError(error, 'read')
      else console.warn(`[vue-smart-state] read failed for key "${key}"`, error)
      return { value: undefined, expires }
    }
    if (result.issues) {
      const messages = result.issues.map((issue) => issue.message).join('; ')
      return {
        value: undefined,
        expires,
        rejected: new Error(`schema validation failed for key "${key}": ${messages}`)
      }
    }
    return migrated ? { value: result.value, expires, migrated } : { value: result.value, expires }
  }
  const out = parse ? parse(value) : (value as T)
  return migrated ? { value: out, expires, migrated } : { value: out, expires }
}
