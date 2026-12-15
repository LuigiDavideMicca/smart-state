// Framework-free tests of the persisted format, run by `bun test`: no DOM
// needed. Behaviour in a browser, per adapter, is the conformance suite's.
import { describe, expect, it } from 'bun:test'
import {
  json,
  readSmartCookie,
  type StandardSchemaV1
} from '../src/index'
import {
  decodeStored,
  encodeEnvelope,
  isEnvelope
} from '../src/internal'
import fixtures from './fixtures/envelopes.json'

const header = (key: string, raw: string): string => `a=1; ${encodeURIComponent(key)}=${encodeURIComponent(raw)}; b=2`

describe('the envelope fixtures', () => {
  for (const { name, options, value, raw } of fixtures) {
    const { ttl, version } = options as { ttl?: number; version?: number }
    it(`encodes ${name} byte for byte`, () => {
      // fixtures are written at time 0, so the expiry is the ttl itself
      expect(encodeEnvelope(json.write(value), ttl, version)).toBe(raw)
    })
    it(`decodes ${name}`, () => {
      const decoded = decodeStored(raw, version === undefined ? {} : { version }, 'k')
      if (ttl !== undefined) {
        // expired by now: it was written at time 0
        expect(decoded).toEqual({ value: undefined, expires: ttl, expired: true })
      } else {
        expect(decoded.value).toEqual(value)
      }
    })
  }

  it('keeps the key order __vss, value, expires, v', () => {
    expect(encodeEnvelope('1', 5, 2)).toBe('{"__vss":1,"value":"1","expires":5,"v":2}')
    expect(isEnvelope(JSON.parse(encodeEnvelope('1', 5, 2)))).toBe(true)
    expect(isEnvelope({ __vss: 2, value: '1' })).toBe(false)
    expect(isEnvelope({ __vss: 1, value: 1 })).toBe(false)
  })
})

describe('decodeStored', () => {
  const future = Date.now() + 60_000
  const envelope = (value: unknown, v?: number): string =>
    JSON.stringify({ __vss: 1, value: JSON.stringify(value), expires: future, ...(v === undefined ? {} : { v }) })

  it('reads plain values written before envelopes existed (version 0)', () => {
    expect(decodeStored('{"a":1}', {}, 'k').value).toEqual({ a: 1 })
    expect(decodeStored('[1]', { version: 0 }, 'k').value).toEqual([1])
  })

  it('migrates older versions and says so', () => {
    const decoded = decodeStored(envelope({ name: 'Ada' }, 1), { version: 2, migrate: (v) => ({ ...(v as object), m: 1 }) }, 'k')
    expect(decoded as unknown).toEqual({ value: { name: 'Ada', m: 1 }, expires: future, migrated: true })
  })

  it('discards an older version without migrate, or when migrate returns undefined', () => {
    expect(decodeStored(envelope(1, 1), { version: 2 }, 'k')).toEqual({ value: undefined, expires: future, discarded: true })
    expect(decodeStored(envelope(1, 1), { version: 2, migrate: (): undefined => undefined }, 'k').discarded).toBe(true)
  })

  it('rejects a newer version without calling migrate', () => {
    let called = false
    const decoded = decodeStored(envelope(1, 3), { version: 2, migrate: () => ((called = true), 1) }, 'k')
    expect(decoded.value).toBeUndefined()
    expect(decoded.rejected?.message).toContain('newer than version 2')
    expect(called).toBe(false)
  })

  it('runs a Standard Schema, which wins over parse', () => {
    const schema: StandardSchemaV1<unknown, number> = {
      '~standard': { version: 1, vendor: 't', validate: (v) => (typeof v === 'number' ? { value: v * 2 } : { issues: [{ message: 'nope' }] }) }
    }
    expect(decodeStored('2', { schema, parse: () => 0 }, 'k').value).toBe(4)
    expect(decodeStored('"x"', { schema }, 'k').rejected?.message).toBe('schema validation failed for key "k": nope')
  })

  it('refuses async schemas', () => {
    const schema: StandardSchemaV1<unknown, number> = {
      '~standard': { version: 1, vendor: 't', validate: (v) => Promise.resolve({ value: v as number }) }
    }
    expect(decodeStored('2', { schema }, 'k').unsupported?.message).toContain('async schema')
  })

  it('throws what parse and the serializer throw', () => {
    expect(() => decodeStored('1', { parse: () => { throw new Error('bad') } }, 'k')).toThrow('bad')
    expect(() => decodeStored('not json', {}, 'k')).toThrow()
    expect(decodeStored('raw text', { serializer: { read: (s) => s.toUpperCase(), write: String } }, 'k').value).toBe('RAW TEXT')
  })
})

describe('readSmartCookie', () => {
  it('reads plain values and envelopes from a Cookie header', () => {
    expect(readSmartCookie(header('theme', '"dark"'), 'theme')).toBe('dark')
    expect(readSmartCookie(header('t', JSON.stringify({ __vss: 1, value: '"dark"', v: 2 })), 't', { version: 2 })).toBe('dark')
  })

  it('returns undefined for missing, expired, newer, invalid or badly encoded cookies', () => {
    expect(readSmartCookie(null, 'theme')).toBeUndefined()
    expect(readSmartCookie('a=1', 'theme')).toBeUndefined()
    expect(readSmartCookie(header('t', JSON.stringify({ __vss: 1, value: '1', expires: 1 })), 't')).toBeUndefined()
    expect(readSmartCookie(header('t', JSON.stringify({ __vss: 1, value: '1', v: 3 })), 't', { version: 2 })).toBeUndefined()
    expect(readSmartCookie(header('t', 'not json'), 't')).toBeUndefined()
    expect(readSmartCookie('t=%E0%A4%A', 't')).toBeUndefined()
  })

  it('encodes cookie names like cookieStorage writes them', () => {
    expect(readSmartCookie(header('my key/é', '7'), 'my key/é')).toBe(7)
  })
})
