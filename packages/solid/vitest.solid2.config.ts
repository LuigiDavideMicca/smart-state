import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { workspaceAlias } from '../../vitest.shared'

// The same sources on Solid 2, installed beside Solid 1 under another name.
export default defineConfig({
  resolve: {
    alias: { ...workspaceAlias, 'solid-js': fileURLToPath(new URL('./node_modules/solid-js-2/dist/solid.js', import.meta.url)) },
    conditions: ['browser']
  },
  test: { environment: 'happy-dom', include: ['tests/solid2/**/*.test.ts'] }
})
