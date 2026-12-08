import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    // a linked vue-smart-state must share this project's vue, as it does in an app
    dedupe: ['vue'],
    alias: {
      '#app': fileURLToPath(new URL('./tests/nuxt-app.ts', import.meta.url))
    }
  },
  test: {
    environment: 'happy-dom',
    // the website in site/ is its own app, with its own checks
    exclude: [...configDefaults.exclude, 'site/**']
  }
})
