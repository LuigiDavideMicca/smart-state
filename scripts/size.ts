// Size budget: what an app ships for the import it writes, @smart-state/core
// included, the framework left external, minified and gzipped. Fails when any
// is over its budget. Run after `bun run build`.
//
// Budgets sit just above what was reached: a change that costs more says so
// here, and raises its line on purpose.
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const entries: Array<{ from: string; take: string; budget: number }> = [
  { from: '@smart-state/core', take: 'createSmartState', budget: 5600 },
  { from: '@smart-state/core/lite', take: 'createSmartState', budget: 3150 },
  { from: '@smart-state/react', take: 'useSmartState', budget: 5300 },
  { from: '@smart-state/react/lite', take: 'useSmartState', budget: 2950 },
  { from: '@smart-state/vue', take: 'useState', budget: 6400 },
  { from: '@smart-state/vue/lite', take: 'useState', budget: 4100 },
  { from: '@smart-state/solid', take: 'createSmartState', budget: 5900 },
  { from: '@smart-state/solid/lite', take: 'createSmartState', budget: 3550 },
  { from: '@smart-state/svelte', take: 'smartState', budget: 6150 },
  { from: '@smart-state/svelte/lite', take: 'smartState', budget: 3800 },
  { from: '@smart-state/core', take: 'cookieStorage', budget: 850 },
  { from: '@smart-state/react/server', take: 'readSmartCookie', budget: 1500 },
  // beside a state, which an app with one of these has already
  { from: '@smart-state/core/idb', take: 'indexedDBStorage', budget: 850 },
  { from: '@smart-state/core/url', take: 'urlStorage', budget: 600 },
  { from: '@smart-state/core/serializers', take: 'richJson', budget: 750 },
  { from: '@smart-state/core/crypto', take: 'encrypted', budget: 850 },
  { from: '@smart-state/core/compress', take: 'compressed', budget: 700 },
  { from: '@smart-state/core/history', take: 'withHistory', budget: 550 }
]

const root = fileURLToPath(new URL('..', import.meta.url))
let failed = false
for (const { from, take, budget } of entries) {
  const [, name, sub = 'index'] = from.split('/') as [string, string, string?]
  const dir = `${root}packages/${name}`
  const result = await build({
    stdin: { contents: `export { ${take} } from './dist/${sub}.js'`, resolveDir: dir },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    external: ['react', 'vue', 'solid-js', 'svelte', 'svelte/*'],
    // resolve @smart-state/core to its build, as an app would
    conditions: ['import'],
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent'
  })
  const code = result.outputFiles[0]!.contents
  const gzip = gzipSync(code, { level: 9 }).length
  const over = gzip > budget
  failed ||= over
  console.log(
    `${over ? 'FAIL' : 'ok  '}  ${`${from} { ${take} }`.padEnd(48)} ${String(code.length).padStart(6)} B min  ${String(gzip).padStart(5)} B min+gzip  (budget ${budget})`
  )
}
if (failed) process.exit(1)
