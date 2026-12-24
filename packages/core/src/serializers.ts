// @smart-state/core/serializers: ready-made serializers for values plain
// JSON cannot carry.
import type { Serializer } from './envelope'

type Tagged = { $t: string; v?: unknown }

const isTagged = (node: unknown): node is Tagged =>
  typeof node === 'object' && node !== null && !Array.isArray(node) && typeof (node as Tagged).$t === 'string'

const revive = (node: unknown): unknown => {
  if (Array.isArray(node)) return node.map(revive)
  if (typeof node !== 'object' || node === null) return node
  if (isTagged(node)) {
    const { $t, v } = node
    switch ($t) {
      case 'Date':
        return new Date(v === null ? NaN : (v as string))
      case 'Map':
        return new Map((revive(v) as Array<[unknown, unknown]>))
      case 'Set':
        return new Set(revive(v) as unknown[])
      case 'BigInt':
        return BigInt(v as string)
      case 'undefined':
        return undefined
      case 'Number':
        return Number(v)
      case 'RegExp':
        return new RegExp(...(v as [string, string]))
      case 'Object':
        // an object of the app's own that had a `$t` key: its fields, not a tag
        return reviveFields(v as Record<string, unknown>)
    }
  }
  return reviveFields(node as Record<string, unknown>)
}

const reviveFields = (node: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(node)) {
    // defined, not assigned: a stored "__proto__" key stays a plain field
    if (key === '__proto__') {
      Object.defineProperty(out, key, { value: revive(value), enumerable: true, writable: true, configurable: true })
    } else out[key] = revive(value)
  }
  return out
}

/**
 * JSON that keeps `Date`, `Map`, `Set`, `BigInt`, `undefined`, `NaN`,
 * `Infinity` and `RegExp`, as tagged objects (`{"$t":"Date","v":"…"}`). A
 * value with none of them is written as plain JSON, byte for byte, so it
 * reads what the default serializer wrote and the other way round.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const richJson: Serializer<any> = {
  write: (value) => {
    // plain objects that carry a `$t` key of their own are wrapped, once
    const escaped = new WeakSet<object>()
    return JSON.stringify(value, function (this: Record<string, unknown>, key, encoded: unknown) {
      const raw = this[key]
      if (raw instanceof Date) return { $t: 'Date', v: Number.isNaN(raw.getTime()) ? null : raw.toISOString() }
      if (raw instanceof Map) return { $t: 'Map', v: [...raw] }
      if (raw instanceof Set) return { $t: 'Set', v: [...raw] }
      if (raw instanceof RegExp) return { $t: 'RegExp', v: [raw.source, raw.flags] }
      if (typeof raw === 'bigint') return { $t: 'BigInt', v: raw.toString() }
      if (raw === undefined) return { $t: 'undefined' }
      if (typeof raw === 'number' && !Number.isFinite(raw)) return { $t: 'Number', v: String(raw) }
      if (isTagged(raw) && !escaped.has(raw)) {
        const copy = { ...raw }
        escaped.add(copy)
        return { $t: 'Object', v: copy }
      }
      return encoded
    })
  },
  read: (raw) => revive(JSON.parse(raw))
}
