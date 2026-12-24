import { defineConfig } from 'tsdown'

// ESM only, like Solid itself. The code has no JSX and no server/browser
// split (the store checks for a window at runtime), so every export condition
// Solid's tooling looks for - solid, browser, node - points at one file.
export default defineConfig({
  entry: ['src/index.ts', 'src/lite.ts'],
  format: ['esm'],
  platform: 'neutral',
  target: 'es2020',
  dts: { generator: 'oxc' },
  sourcemap: true,
  clean: true,
  minify: true,
  deps: { neverBundle: ['solid-js', '@smart-state/core', '@smart-state/core/internal', '@smart-state/core/lite'] }
})
