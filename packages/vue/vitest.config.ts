import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'happy-dom',
    // the website in site/ is its own app, with its own checks
    exclude: [...configDefaults.exclude, 'site/**']
  }
})
