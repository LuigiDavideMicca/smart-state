// The persisted format every smart-state adapter reads and writes. A plain
// serialized value, or, with a ttl or a version, the envelope
// `{"__vss":1,"value":"<serialized>","expires":<ms>,"v":<version>}`.
// Locked by byte-level fixtures (tests/fixtures): React, Vue, Solid, Svelte
// and vanilla stores read each other's values, in one tab or across tabs.

/** A value, or a promise of it: what an async storage, serializer or migration may return. */
export type MaybePromise<T> = T | Promise<T>

export const isPromise = (value: unknown): value is Promise<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

/** `f` on a value now, or once its promise settles: sync stays sync. */
export const andThen = <A, B>(value: MaybePromise<A>, f: (a: A) => MaybePromise<B>): MaybePromise<B> =>
  isPromise(value) ? value.then(f) : f(value)

/** Turns a value to the stored string and back. Either side may be async (encryption, compression). */
export interface Serializer<T> {
  read: (raw: string) => MaybePromise<T>
  write: (value: T) => MaybePromise<string>
}

/** Minimal synchronous storage contract; `localStorage`-compatible. */
export interface StorageLike {
  readonly name?: string
  watch?: (listener: (key: string | null) => void) => () => void
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

/**
 * A storage whose methods may return promises: IndexedDB, React Native's
 * AsyncStorage, localForage, a server. Every `StorageLike` is one.
 */
export interface AsyncStorageLike {
  /**
   * What tells this storage from others: two storages with one name are the
   * same to smart-state, and their tabs talk on a channel of that name.
   * Without it each storage object is its own: create it once, outside
   * components.
   */
  readonly name?: string
  /**
   * Call `listener` when something else changed the storage (a key, or null
   * for any); returns the remover. For a storage that can tell: the URL on
   * back and forward, a server that pushes.
   */
  watch?: (listener: (key: string | null) => void) => () => void
  getItem: (key: string) => MaybePromise<string | null>
  setItem: (key: string, value: string) => MaybePromise<void>
  removeItem: (key: string) => MaybePromise<void>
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
  /** Custom (de)serialization, sync or async; defaults to JSON (so NaN, Date, Map, Set… need one). */
  serializer?: Serializer<T>
  /** Validate untrusted data from storage or other tabs: return the value or throw. */
  parse?: (value: unknown) => T
  /**
   * Standard Schema (zod 4, valibot, arktype…) run on hydration and cross-tab
   * data; invalid values fall back to the initial value. Wins over `parse`.
   * An async schema makes hydration async: see `hydrated()`.
   */
  schema?: StandardSchemaV1<unknown, T>
  /** Schema version of the persisted value. Bump it when the shape changes. */
  version?: number
  /**
   * Upgrade values persisted with an older version; return undefined to discard
   * them. May be async. A value with a newer version is never passed here: the
   * initial value is used, `onError` is called and storage keeps it until the
   * next write.
   */
  migrate?: ((value: unknown, fromVersion: number) => MaybePromise<T | undefined>) | MigrationSteps
}

/**
 * One step per version: `steps[n]` turns the shape of version `n - 1` into
 * the shape of version `n`. They run in order from the stored version up; a
 * version without a step keeps the shape it had.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MigrationSteps = Record<number, (value: any) => unknown>

const migrated = (
  migrate: ((value: unknown, fromVersion: number) => unknown) | MigrationSteps,
  value: unknown,
  from: number,
  to: number
): MaybePromise<unknown> => {
  if (typeof migrate === 'function') return migrate(value, from)
  let current: MaybePromise<unknown> = value
  for (let version = from + 1; version <= to; version++) {
    const step = migrate[version]
    if (step) current = andThen(current, step)
  }
  return current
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

/** Whether a stored string can be an envelope: its first key is always `__vss`. */
const ENVELOPED = /^\s*\{\s*"__vss"/

/** The envelope a stored string is, if it is one; a plain value is not parsed. */
export const envelopeOf = (raw: string): Envelope | undefined => {
  if (!ENVELOPED.test(raw)) return undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    return isEnvelope(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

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
  // a value of the app's own that looks like an envelope goes inside one
  if (expires === undefined && version === undefined && !ENVELOPED.test(written)) return written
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
}

/**
 * A stored string back to a value: envelope (ttl, version), serializer,
 * migrate, then schema or parse. Synchronous when every step is, a promise
 * as soon as one of them is async. Throws (or rejects with) what the
 * serializer, `migrate` or `parse` throw; schema issues and newer versions
 * come back as `rejected`.
 */
export function decodeStored<T>(raw: string, options: DecodeOptions<T>, key: string): MaybePromise<Decoded<T>> {
  const { serializer, parse, schema, version, migrate } = options
  // told by its first bytes: a plain value is parsed once, and one that is not
  // JSON (encrypted, compressed) does not cost a thrown SyntaxError
  const envelope = envelopeOf(raw)
  const expires = envelope?.expires
  if (expires !== undefined && Date.now() > expires) return { value: undefined, expires, expired: true }
  const fromVersion = envelope?.v ?? 0
  const read: MaybePromise<unknown> = (serializer ?? json).read(envelope ? envelope.value : raw)

  const validate = (current: unknown, upgraded: boolean): MaybePromise<Decoded<T>> => {
    const done = (final: unknown): Decoded<T> =>
      upgraded ? { value: final as T, expires, migrated: true } : { value: final as T, expires }
    if (schema) {
      return andThen(schema['~standard'].validate(current), (result) => {
        if (result.issues) {
          const messages = result.issues.map((issue) => issue.message).join('; ')
          return {
            value: undefined,
            expires,
            rejected: new Error(`schema validation failed for key "${key}": ${messages}`)
          }
        }
        return done(result.value)
      })
    }
    return done(parse ? parse(current) : current)
  }

  return andThen(read, (current) => {
    if (version === undefined || fromVersion === version) return validate(current, false)
    // Written by a newer release (the app was rolled back): migrate only knows
    // older shapes, and the data stays for the release that wrote it.
    if (fromVersion > version) {
      return {
        value: undefined,
        expires,
        rejected: new Error(`stored version ${fromVersion} of key "${key}" is newer than version ${version}`)
      }
    }
    if (!migrate) return { value: undefined, expires, discarded: true }
    return andThen(migrated(migrate, current, fromVersion, version), (upgraded) =>
      upgraded === undefined ? { value: undefined, expires, discarded: true } : validate(upgraded, true)
    )
  })
}
