import { defineConfig } from 'tsdown'

// ESM only, as Nuxt modules are; file names as @nuxt/module-builder's.
export default defineConfig({
  entry: ['src/module.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'es2022',
  dts: { generator: 'oxc' },
  clean: true,
  fixedExtension: true,
  deps: { neverBundle: [/^@smart-state\//, /^@nuxt\//, 'nuxt'] }
})
