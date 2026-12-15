// richJson: JSON that keeps Date, Map, Set, BigInt, undefined, NaN,
// Infinity and RegExp, and writes plain JSON when there is nothing special.
import { describe, expect, it } from 'bun:test'
import { richJson } from '../src/serializers'

const roundTrip = (value: unknown): unknown => richJson.read(richJson.write(value) as string)

describe('richJson', () => {
  it('richJson round-trips Date, Map, Set, BigInt, NaN', () => {
    const value = {
      at: new Date('2026-12-15T10:00:00.000Z'),
      tags: new Set(['a', 'b']),
      byId: new Map<number, string>([[1, 'one']]),
      big: 12345678901234567890n,
      nan: NaN,
      inf: Infinity,
      ninf: -Infinity,
      none: undefined,
      re: /a+b/gi,
      list: [new Date(0), new Set([1])]
    }
    expect(roundTrip(value)).toEqual(value)
  })

  it('richJson writes plain JSON for plain values', () => {
    const plain = { a: 1, b: ['x', true, null], c: { d: 'e' } }
    expect(richJson.write(plain)).toBe(JSON.stringify(plain))
  })

  it('richJson reads plain JSON written by 0.5', () => {
    expect(richJson.read('{"a":1,"b":[2]}')).toEqual({ a: 1, b: [2] })
  })

  it('a plain object that looks like a tag survives', () => {
    const tricky = { $t: 'Date', v: 'not a date' }
    expect(roundTrip(tricky)).toEqual(tricky)
  })
})

describe('richJson and prototypes', () => {
  it('a stored __proto__ key is a plain field, not a prototype', () => {
    const revived = richJson.read('{"a":{"__proto__":{"isAdmin":true}}}') as { a: Record<string, unknown> }
    expect((revived.a as { isAdmin?: unknown }).isAdmin).toBeUndefined()
    expect(Object.getPrototypeOf(revived.a)).toBe(Object.prototype)
  })
})
