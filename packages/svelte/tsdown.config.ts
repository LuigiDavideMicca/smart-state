import { defineConfig } from 'tsdown'

// ESM only, like Svelte itself. Plain JavaScript: the source uses no rune, so
// consumers import it like any module, no compile step; the `svelte` export
// condition points at the same file for Svelte-aware tooling.
export default defineConfig({
  entry: ['src/index.ts', 'src/lite.ts'],
  format: ['esm'],
  platform: 'neutral',
  target: 'es2022',
  dts: { generator: 'oxc' },
  sourcemap: true,
  clean: true,
  minify: true,
  deps: { neverBundle: ['svelte', 'svelte/reactivity', '@smart-state/core', '@smart-state/core/internal', '@smart-state/core/lite'] }
})
