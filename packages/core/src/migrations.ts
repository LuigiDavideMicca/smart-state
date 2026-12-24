import { andThen, type MaybePromise } from './envelope'

/**
 * One step per version: `steps[n]` turns the shape of version `n - 1` into
 * the shape of version `n`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MigrationSteps = Record<number, (value: any) => unknown>

/**
 * A `migrate` of one step per version: `migrate: migrations({ 2: …, 3: … })`.
 * The steps after the stored version run in order; a version without one
 * keeps the shape it had. A step that returns undefined discards the value.
 */
export const migrations =
  <T>(steps: MigrationSteps): ((value: unknown, fromVersion: number) => MaybePromise<T | undefined>) =>
  (value, fromVersion) =>
    // integer keys come in ascending order
    Object.keys(steps).reduce<MaybePromise<unknown>>(
      (current, version) =>
        Number(version) > fromVersion
          ? andThen(current, (shape) => (shape === undefined ? undefined : steps[Number(version)]!(shape)))
          : current,
      value
    ) as MaybePromise<T | undefined>

/**
 * A `writeDebounce` that writes at once, then at most every `ms`, the last
 * value always landing: `writeDebounce: throttle(500)`.
 */
export const throttle =
  (ms: number): ((lastWrite: number) => number) =>
  (lastWrite) =>
    // a clock set back must not hold the write until it catches up
    lastWrite > Date.now() ? 0 : lastWrite + ms
