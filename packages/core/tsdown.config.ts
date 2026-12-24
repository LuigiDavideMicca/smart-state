import { transform } from 'esbuild'
import { defineConfig } from 'tsdown'

// Names only the engine uses, short in the build: bundlers shorten variables,
// not properties, and these are a good part of what an app ships. Fixed, not
// generated: two copies of the package in one page share their stores. Never
// one that an adapter or an app reads (SmartStore, the options, the controls);
// `e` and `v` are left out, an envelope has a `v`.
const SHORT = Object.fromEntries(
  [
    'listeners', 'live', 'asleep', 'wake', 'heard', 'busy', 'release', 'dispose', 'sync', 'lite', 'moved', 'signature',
    'stores', 'watchers', 'dormant', 'changes', 'storageIds', 'storageCount', 'listening', 'held', 'create', 'full'
  ].map((name, i) => [name, 'abcdfghijklmnopqrstuwxyz'[i]!])
)
const shorten = {
  name: 'shorten-internals',
  async renderChunk(code: string, chunk: { fileName: string }) {
    if (!/\.c?js$/.test(chunk.fileName)) return null
    const result = await transform(code, {
      mangleProps: new RegExp(`^(${Object.keys(SHORT).join('|')})$`),
      mangleCache: SHORT,
      sourcemap: true,
      sourcefile: chunk.fileName
    })
    return { code: result.code, map: result.map }
  }
}

export default defineConfig({
  entry: ['src/index.ts', 'src/internal.ts', 'src/idb.ts', 'src/serializers.ts', 'src/crypto.ts', 'src/devtools.ts', 'src/lite.ts', 'src/url.ts', 'src/compress.ts', 'src/history.ts'],
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: { generator: 'oxc' },
  sourcemap: true,
  clean: true,
  minify: true,
  plugins: [shorten]
})
