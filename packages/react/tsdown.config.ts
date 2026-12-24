import { defineConfig, type UserConfig } from 'tsdown'

const shared: UserConfig = {
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: { generator: 'oxc' },
  sourcemap: true,
  clean: false,
  minify: true,
  // the engine is a dependency, never bundled: one module, one registry of
  // keyed stores, shared with every other binding in the app
  deps: { neverBundle: ['react', '@smart-state/core', '@smart-state/core/internal', '@smart-state/core/lite'] }
}

export default defineConfig([
  // `@smart-state/react`: the hooks, a client module for React Server Components.
  { ...shared, clean: true, entry: ['src/index.ts', 'src/lite.ts'], banner: { js: "'use client'" } },
  // `@smart-state/react/server`: no React and no 'use client', so Server
  // Components can call readSmartCookie.
  { ...shared, entry: ['src/server.ts'] }
])
