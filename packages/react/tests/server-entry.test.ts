// @vitest-environment node
// `@smart-state/react/server` must be callable from a React Server Component:
// the built files carry no 'use client' directive and import neither React nor
// the client entry, only the framework-free @smart-state/core. Checked on the
// real build output, which this suite produces (core first, then this package).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { readSmartCookie as rootReadSmartCookie } from '../src/index'

type ServerEntry = typeof import('../src/server')

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = (file: string): string => resolve(root, 'dist', file)
const read = (file: string): string => readFileSync(dist(file), 'utf8')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
  exports: Record<string, { import: { types: string; default: string }; require: { types: string; default: string } }>
}

const header = (value: string): string => `a=1; theme=${encodeURIComponent(value)}; b=2`

beforeAll(() => {
  const require = createRequire(import.meta.url)
  const tsdown = resolve(dirname(require.resolve('tsdown/package.json')), 'dist/run.mjs')
  execFileSync(process.execPath, [tsdown, '--logLevel', 'error'], { cwd: resolve(root, '../core'), stdio: 'inherit' })
  execFileSync(process.execPath, [tsdown, '--logLevel', 'error'], { cwd: root, stdio: 'inherit' })
}, 120_000)

describe('@smart-state/react/server build', () => {
  it('is wired in package.json exports, ESM, CJS and types', () => {
    const entry = pkg.exports['./server']!
    expect(entry).toEqual({
      import: { types: './dist/server.d.ts', default: './dist/server.js' },
      require: { types: './dist/server.d.cts', default: './dist/server.cjs' }
    })
    for (const file of [entry.import.types, entry.import.default, entry.require.types, entry.require.default]) {
      expect(existsSync(resolve(root, file)), file).toBe(true)
    }
  })

  it('has no use client directive and no React or client-entry import', () => {
    for (const file of ['server.js', 'server.cjs']) {
      const code = read(file)
      expect(code, file).not.toMatch(/use client/)
      expect(code, file).not.toMatch(/["'`]react["'`]/)
      expect(code, file).not.toMatch(/["'`]@smart-state\/react["'`]/)
      expect(code, file).toMatch(/["'`]@smart-state\/core["'`]/)
    }
  })

  it('leaves the root entry a client module', () => {
    expect(read('index.js').startsWith("'use client'")).toBe(true)
    expect(read('index.cjs').startsWith("'use client'")).toBe(true)
  })

  it('types come from @smart-state/core, like the root entry, so SmartStateRegistry augmentation applies', () => {
    for (const file of ['server.d.ts', 'server.d.cts', 'index.d.ts', 'index.d.cts']) {
      const types = read(file)
      expect(types, file).toMatch(/from "@smart-state\/core"/)
      expect(types, file).toMatch(/readSmartCookie/)
      expect(types, file).toMatch(/SmartStateRegistry/)
    }
  })

  it('ESM and CJS builds export readSmartCookie and cookieStorage, decoding like the root entry', async () => {
    const esm = (await import(pathToFileURL(dist('server.js')).href)) as ServerEntry
    const cjs = createRequire(import.meta.url)(dist('server.cjs')) as ServerEntry
    const envelope = (v: number, expires?: number): string =>
      JSON.stringify({ __vss: 1, value: JSON.stringify({ n: 1 }), v, ...(expires === undefined ? {} : { expires }) })
    const cases: Array<[string | null | undefined, Parameters<ServerEntry['readSmartCookie']>[2]]> = [
      [header('"dark"'), undefined],
      [header(envelope(2, Date.now() + 60_000)), { version: 2 }],
      [header(envelope(2, Date.now() - 1)), { version: 2 }],
      [header(envelope(1)), { version: 2, migrate: (old) => ({ ...(old as object), migrated: true }) }],
      [header(envelope(3)), { version: 2 }],
      [header('not json'), undefined],
      [header('%E0%A4%A'), undefined],
      ['a=1', undefined],
      [null, undefined]
    ]
    for (const entry of [esm, cjs]) {
      expect(typeof entry.readSmartCookie).toBe('function')
      expect(typeof entry.cookieStorage).toBe('function')
      for (const [cookie, options] of cases) {
        expect(entry.readSmartCookie(cookie, 'theme', options)).toEqual(rootReadSmartCookie(cookie, 'theme', options))
      }
      expect(entry.readSmartCookie(header('"dark"'), 'theme')).toBe('dark')
      // No document on the server: cookieStorage reads null and writes no-op.
      const storage = entry.cookieStorage()
      expect(storage.getItem('theme')).toBeNull()
      expect(() => storage.setItem('theme', '"dark"')).not.toThrow()
    }
  })
})
