import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { workspaceAlias } from '../../vitest.shared'

// one page per binding, each from the workspace sources
const pages = ['react', 'vue', 'solid', 'svelte', 'vanilla']
const source = (path: string): string => resolve(__dirname, '..', path)
export default defineConfig({
  // every binding from its sources, built or not
  resolve: {
    alias: {
      ...workspaceAlias,
      '@smart-state/react': source('react/src/index.ts'),
      '@smart-state/solid': source('solid/src/index.ts'),
      '@smart-state/svelte': source('svelte/src/index.ts')
    },
    conditions: ['browser']
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: 'dist',
    rollupOptions: { input: Object.fromEntries(pages.map((page) => [page, resolve(__dirname, `pages/${page}.html`)])) }
  }
})
