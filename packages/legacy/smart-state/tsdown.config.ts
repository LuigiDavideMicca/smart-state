import { defineConfig, type UserConfig } from 'tsdown'

const shared: UserConfig = {
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: { generator: 'oxc' },
  clean: false,
  deps: { neverBundle: [/^@smart-state\//, 'react'] }
}

export default defineConfig([
  { ...shared, clean: true, entry: ['src/index.ts'], banner: { js: "'use client'" } },
  { ...shared, entry: ['src/server.ts'] }
])
