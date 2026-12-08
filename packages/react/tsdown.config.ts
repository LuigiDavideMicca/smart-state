import { defineConfig, type UserConfig } from 'tsdown'

const shared: UserConfig = {
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: { generator: 'oxc' },
  sourcemap: true,
  clean: true,
  minify: true
}

export default defineConfig([
  // `smart-state`: the hooks, a client module for React Server Components.
  {
    ...shared,
    entry: ['src/index.ts'],
    deps: { neverBundle: ['react'] },
    banner: { js: "'use client'" }
  },
  // `smart-state/server`: no React and no 'use client', so Server Components can
  // call readSmartCookie. Bundles its own copy of the (stateless) cookie and
  // decode code; its types import the root entry's, so registry augmentation
  // applies to both.
  {
    ...shared,
    entry: ['src/server.ts'],
    deps: { neverBundle: ['react', 'smart-state'] }
  }
])
