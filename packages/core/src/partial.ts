// `pick` and `omit`: `partialize` by path, tree-shaken when unused.
import { isPlainObject } from './keyed'
import type { Partialize } from './types'

/** The paths into an object: `'user'`, `'user.email'`. */
export type PathOf<T, Depth extends 0[] = []> = Depth['length'] extends 4
  ? never
  : T extends readonly unknown[] | Date | Map<unknown, unknown> | Set<unknown> | ((...args: never[]) => unknown)
    ? never
    : T extends object
      ? { [K in keyof T & string]: K | `${K}.${PathOf<NonNullable<T[K]>, [...Depth, 0]>}` }[keyof T & string]
      : never

/**
 * Lay a stored object over the defaults at every depth: fields the stored one
 * lacks come from the defaults. Arrays and class instances are replaced whole.
 */
export const mergeDeep = <T>(stored: T, defaults: T): T => {
  if (!isPlainObject(stored) || !isPlainObject(defaults)) return stored
  const out: Record<string, unknown> = { ...defaults }
  for (const [key, value] of Object.entries(stored)) {
    // defined, not assigned: a stored "__proto__" key stays a plain field
    Object.defineProperty(out, key, {
      value: Object.prototype.hasOwnProperty.call(defaults, key) ? mergeDeep(value, defaults[key]) : value,
      enumerable: true,
      writable: true,
      configurable: true
    })
  }
  return out as T
}

const without = (value: unknown, path: string[]): unknown => {
  const [head, ...rest] = path
  if (!isPlainObject(value) || head === undefined || !Object.prototype.hasOwnProperty.call(value, head)) return value
  const { [head]: field, ...others } = value
  return rest.length === 0 ? others : { ...others, [head]: without(field, rest) }
}

const only = (value: unknown, paths: string[][]): unknown => {
  if (!isPlainObject(value) || paths.some((path) => path.length === 0)) return value
  const out: Record<string, unknown> = {}
  for (const head of new Set(paths.map((path) => path[0]!))) {
    if (!Object.prototype.hasOwnProperty.call(value, head)) continue
    out[head] = only(
      value[head],
      paths.filter((path) => path[0] === head).map((path) => path.slice(1))
    )
  }
  return out
}

const split = (paths: string[]): string[][] => paths.map((path) => path.split('.'))

/** Persist everything but these paths: `partialize: omit('token', 'user.email')`. */
export const omit = <T>(...paths: PathOf<T>[]): Partialize<T> =>
  Object.assign((value: T) => split(paths).reduce<unknown>(without, value) as Partial<T>, { merge: mergeDeep })

/** Persist only these paths: `partialize: pick('theme', 'user.name')`. */
export const pick = <T>(...paths: PathOf<T>[]): Partialize<T> =>
  Object.assign((value: T) => only(value, split(paths)) as Partial<T>, { merge: mergeDeep })
