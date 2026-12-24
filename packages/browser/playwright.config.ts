import { defineConfig, devices } from '@playwright/test'

const port = 4317
const nuxtPort = 4318
// Firefox runs in CI (installed there with the others); locally, the
// browsers this machine has
const local = process.env.CI ? [] : (process.env.PW_BROWSERS ?? 'chromium,webkit').split(',')
const all = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } }
]
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: process.env.CI ? all : all.filter((project) => local.includes(project.name)),
  webServer: [
    {
      command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
      url: `http://127.0.0.1:${port}/pages/vanilla.html`,
      reuseExistingServer: false
    },
    {
      // the production build of nuxt/, made by `bun run build:nuxt`
      command: 'node nuxt/.output/server/index.mjs',
      url: `http://127.0.0.1:${nuxtPort}/local`,
      reuseExistingServer: false,
      env: {
        HOST: '127.0.0.1',
        NITRO_HOST: '127.0.0.1',
        PORT: String(nuxtPort),
        NITRO_PORT: String(nuxtPort),
        // over what nuxt.config says: read when the server starts, not at build
        NUXT_PUBLIC_SMART_STATE_PREFIX: 'env-',
        NUXT_PUBLIC_SMART_STATE_DEFAULTS_SYNC_TABS: 'true'
      }
    }
  ]
})
