import { addImports, createResolver, defineNuxtModule } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import type { SmartStateConfig } from './runtime/shared'

export type ModuleOptions = SmartStateConfig

const module: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@smart-state/nuxt',
    configKey: 'smartState',
    compatibility: {
      nuxt: '>=3.15.0'
    }
  },
  defaults: {},
  setup(options, nuxt) {
    // through the public runtime config, so NUXT_PUBLIC_SMART_STATE_* env
    // variables can override it per environment
    const runtimeConfig = nuxt.options.runtimeConfig
    runtimeConfig.public ??= {}
    const current = (runtimeConfig.public.smartState ?? {}) as SmartStateConfig
    runtimeConfig.public.smartState = {
      defaults: { ...options.defaults, ...current.defaults },
      cookie: { ...options.cookie, ...current.cookie }
    }

    const resolver = createResolver(import.meta.url)
    const composable = resolver.resolve('./runtime/useSmartState')
    // Aliased: Nuxt ships its own (server-oriented) useState.
    addImports([
      { name: 'useSmartState', from: composable },
      { name: 'useSmartSelector', from: composable },
      { name: 'cookieStorage', from: composable },
      { name: 'useCookieStorage', from: resolver.resolve('./runtime/useCookieStorage') },
      ...[
        'UseSmartStateOptions',
        'StorageLike',
        'StandardSchemaV1',
        'CookieStorageOptions',
        'SetState',
        'UseStateControls'
      ].map((name) => ({ name, from: composable, type: true }))
    ])
  }
})

export default module
