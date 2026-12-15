// Size budget: each adapter's ESM entry bundled WITH @smart-state/core (what
// an app actually ships for it), the framework left external, minified and
// gzipped. Fails when any entry is over its budget. Run after `bun run build`.
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

// per entry: the main entries 5.5 kB (1.0 added async storage, a write queue
// and the hydration API to every entry, and Vue now carries the core engine),
// the core's opt-in subpaths less
const BUDGET = 5632
const SUBPATH_BUDGET: Record<string, number> = {
  '@smart-state/core/idb': 1024,
  '@smart-state/core/serializers': 1024,
  '@smart-state/core/crypto': 1024,
  '@smart-state/core/devtools': 1536
}

// `marginal`: an opt-in subpath of the core is measured without the engine
// chunk it shares with the main entry, which an app pays for already.
const shared = {
  name: 'core-engine-is-paid',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string; external: boolean }) => void }) {
    b.onResolve({ filter: /^\.\/(store|cookie|envelope)-[\w-]+\.js$/ }, (args) => ({ path: args.path, external: true }))
  }
}

const entries: Array<{ name: string; entry: string; external: string[]; marginal?: boolean }> = [
  { name: '@smart-state/core', entry: 'packages/core/dist/index.js', external: [] },
  ...Object.keys(SUBPATH_BUDGET)
    .map((name) => ({ name, entry: `packages/core/dist/${name.split('/').pop()}.js`, external: [], marginal: true }))
    .filter(({ entry }) => existsSync(fileURLToPath(new URL(`../${entry}`, import.meta.url)))),
  { name: '@smart-state/react', entry: 'packages/react/dist/index.js', external: ['react'] },
  { name: '@smart-state/react/server', entry: 'packages/react/dist/server.js', external: ['react'] },
  { name: '@smart-state/vue', entry: 'packages/vue/dist/index.js', external: ['vue'] },
  { name: '@smart-state/solid', entry: 'packages/solid/dist/index.js', external: ['solid-js'] },
  { name: '@smart-state/svelte', entry: 'packages/svelte/dist/index.js', external: ['svelte', 'svelte/*'] }
]

const root = fileURLToPath(new URL('..', import.meta.url))
let failed = false
const rows: string[] = []
for (const { name, entry, external, marginal } of entries) {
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
    plugins: marginal ? [shared] : [],
    logLevel: 'silent'
  })
  const code = result.outputFiles[0]!.contents
  const gzip = gzipSync(code, { level: 9 }).length
  const budget = SUBPATH_BUDGET[name] ?? BUDGET
  const over = gzip > budget
  failed ||= over
  rows.push(
    `${over ? 'FAIL' : 'ok  '}  ${name.padEnd(28)} ${String(code.length).padStart(6)} B min  ${String(gzip).padStart(5)} B min+gzip  (${(gzip / 1024).toFixed(2)} kB, budget ${budget})`
  )
}
console.log(rows.join('\n'))
console.log(`budget: ${BUDGET} B min+gzip per main entry, core included; the core's subpaths have their own`)
if (failed) process.exit(1)
