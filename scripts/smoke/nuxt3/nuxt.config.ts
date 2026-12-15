export default defineNuxtConfig({
  modules: [process.env.SMOKE_NUXT_MODULE ?? '@smart-state/nuxt'],
  smartState: { defaults: { syncTabs: true }, cookie: { days: 30 } },
  // Nuxt 3 with the app/ directory of Nuxt 4
  future: { compatibilityVersion: 4 },
  compatibilityDate: '2026-01-01',
  telemetry: false
})
