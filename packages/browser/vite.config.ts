import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { workspaceAlias } from '../../vitest.shared'

// one page per binding, each from the workspace sources
const pages = ['react', 'vue', 'solid', 'svelte', 'vanilla']
export default defineConfig({
  resolve: { alias: workspaceAlias, conditions: ['browser'] },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: 'dist',
    rollupOptions: { input: Object.fromEntries(pages.map((page) => [page, resolve(__dirname, `pages/${page}.html`)])) }
  }
})
