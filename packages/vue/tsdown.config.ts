import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/lite.ts'],
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: true,
  sourcemap: true,
  clean: true,
  minify: true,
  deps: { neverBundle: ['vue', '@smart-state/core', '@smart-state/core/internal', '@smart-state/core/lite'] },
  // like tsup: JSDoc is for the .d.ts, not the shipped JavaScript
  outputOptions: { comments: { legal: true, annotation: true, jsdoc: false } },
  // keep tsup's file names: index.js / index.cjs, index.d.ts / index.d.cts
  fixedExtension: false,
  outExtensions: ({ format }) =>
    format === 'cjs' ? { js: '.cjs', dts: '.d.cts' } : { js: '.js', dts: '.d.ts' }
})
