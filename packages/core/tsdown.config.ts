import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/internal.ts', 'src/idb.ts', 'src/serializers.ts'],
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: { generator: 'oxc' },
  sourcemap: true,
  clean: true,
  minify: true
})
