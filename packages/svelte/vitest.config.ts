import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'
import { workspaceAlias } from '../../vitest.shared'

export default defineConfig({
  // tests in .svelte.ts files use runes ($effect.root), compiled by the plugin
  plugins: [svelte()],
  resolve: { alias: workspaceAlias, conditions: ['browser'] },
  test: { environment: 'happy-dom' }
})
