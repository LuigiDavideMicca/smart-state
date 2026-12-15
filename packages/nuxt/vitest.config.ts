import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { workspaceAlias } from '../../vitest.shared'

export default defineConfig({
  resolve: {
    // one vue for the module, @smart-state/vue and the tests, as in an app
    dedupe: ['vue'],
    alias: {
      ...workspaceAlias,
      '#app': fileURLToPath(new URL('./tests/nuxt-app.ts', import.meta.url))
    }
  },
  test: { environment: 'happy-dom', setupFiles: ['./tests/setup.ts'] }
})
