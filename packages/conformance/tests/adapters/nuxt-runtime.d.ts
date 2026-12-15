// The runtime of @smart-state/nuxt, resolved from source by vitest.config.ts
// (with Nuxt's app stand-in as #app); typed here as what it is, Vue's useState
// with Nuxt's payload on top.
declare module '@smart-state/nuxt/runtime' {
  export const useSmartState: typeof import('@smart-state/vue').useState
}
