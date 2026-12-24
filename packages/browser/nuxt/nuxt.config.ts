// A small app over the built @smart-state/nuxt, run from its production build
// by tests/nuxt.spec.ts.
export default defineNuxtConfig({
  modules: ['@smart-state/nuxt'],
  compatibilityDate: '2026-12-01',
  telemetry: false,
  devtools: { enabled: false },
  // both are overridden when the server starts: see playwright.config.ts
  smartState: { prefix: 'built-', defaults: { syncTabs: false } },
  routeRules: {
    '/cached': { swr: 60 },
    '/cached-set': { swr: 60 }
  },
  // a mismatch is reported in production too: here with its details
  vite: { define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true' } }
})
