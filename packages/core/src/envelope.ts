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
   * them. May be async; `migrations` makes one of a step per version. A value with a newer version is never passed here: the
   * initial value is used, `onError` is called and storage keeps it until the
   * next write.
   */
  migrate?: (value: unknown, fromVersion: number) => MaybePromise<T | undefined>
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
  /** undefined unless `valid` */
  value?: T | undefined
  /** the envelope's expiry, if any */
  expires?: number | undefined
  /** false: expired, or outdated with no migration that keeps it */
  valid: boolean
  /** `migrate` upgraded it: storage still holds the old shape */
  migrated?: boolean
}

/** Whether an envelope's time has passed. */
export const isPast = (expires: number | undefined): boolean => expires !== undefined && Date.now() > expires

/**
 * A stored string back to a value: envelope (ttl, version), serializer,
 * migrate, then schema or parse. Synchronous when every step is, a promise
 * as soon as one of them is async. Throws (or rejects with) what a step
 * throws, the schema's issues, and a version newer than the app's.
 */
export function decodeStored<T>(raw: string, options: DecodeOptions<T>, key: string): MaybePromise<Decoded<T>> {
  const { serializer = json, parse, schema, version, migrate } = options
  // told by its first bytes: a plain value is parsed once, and one that is not
  // JSON (encrypted, compressed) does not cost a thrown SyntaxError
  const { value = raw, expires, v = 0 } = envelopeOf(raw) ?? {}
  if (isPast(expires)) return { expires, valid: false }
  const migrated = version !== undefined && v !== version
  return andThen(serializer.read(value), (read) => {
    // Written by a newer release (the app was rolled back): migrate only knows
    // older shapes, and the data stays for the release that wrote it.
    if (migrated && v > version) throw new Error(`"${key}": stored version ${v} is newer than ${version}`)
    return andThen(migrated ? migrate?.(read, v) : read, (current) => {
      if (migrated && current === undefined) return { expires, valid: false }
      const done = (final: unknown): Decoded<T> => ({ value: final as T, expires, valid: true, migrated })
      if (!schema) return done(parse ? parse(current) : current)
      return andThen(schema['~standard'].validate(current), (result) => {
        if (!result.issues) return done(result.value)
        throw new Error(`"${key}": ${result.issues.map((issue) => issue.message).join('; ')}`)
      })
    })
  })
}
