// Size budget: each adapter's ESM entry bundled WITH @smart-state/core (what
// an app actually ships for it), the framework left external, minified and
// gzipped. Fails when any entry is over its budget. Run after `bun run build`.
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const BUDGET = 4096

const entries: Array<{ name: string; entry: string; external: string[] }> = [
  { name: '@smart-state/core', entry: 'packages/core/dist/index.js', external: [] },
  { name: '@smart-state/react', entry: 'packages/react/dist/index.js', external: ['react'] },
  { name: '@smart-state/react/server', entry: 'packages/react/dist/server.js', external: ['react'] },
  { name: '@smart-state/vue', entry: 'packages/vue/dist/index.js', external: ['vue'] },
  { name: '@smart-state/solid', entry: 'packages/solid/dist/index.js', external: ['solid-js'] },
  { name: '@smart-state/svelte', entry: 'packages/svelte/dist/index.js', external: ['svelte', 'svelte/*'] }
]

const root = fileURLToPath(new URL('..', import.meta.url))
let failed = false
const rows: string[] = []
for (const { name, entry, external } of entries) {
  const result = await build({
    entryPoints: [entry],
    absWorkingDir: root,
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    external,
    // resolve @smart-state/core to its build, as an app would
    conditions: ['import'],
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent'
  })
  const code = result.outputFiles[0]!.contents
  const gzip = gzipSync(code, { level: 9 }).length
  const over = gzip > BUDGET
  failed ||= over
  rows.push(
    `${over ? 'FAIL' : 'ok  '}  ${name.padEnd(28)} ${String(code.length).padStart(6)} B min  ${String(gzip).padStart(5)} B min+gzip  (${(gzip / 1024).toFixed(2)} kB)`
  )
}
console.log(rows.join('\n'))
console.log(`budget: ${BUDGET} B (${BUDGET / 1024} kB) min+gzip per entry, core included`)
if (failed) process.exit(1)
