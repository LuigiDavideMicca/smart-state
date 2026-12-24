import { addImports, createResolver, defineNuxtModule } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import type { SmartStateConfig } from './runtime/shared'

export interface ModuleOptions extends SmartStateConfig {
  /**
   * Run the app on the lite engine, about a third smaller: values, cookies and
   * tabs, without ttl, versions, validation, debounce or async storage.
   */
  lite?: boolean
}

const DEFAULTS = [
  'persist',
  'storageType',
  'syncTabs',
  'ttl',
  'writeDebounce',
  'hydrate',
  'deepWatch',
  'shallow',
  'mergeDefaults'
]
const COOKIE = ['days', 'maxAge', 'path', 'domain', 'sameSite', 'secure', 'partitioned']
const unset = (names: string[]): Record<string, null> => Object.fromEntries(names.map((name) => [name, null]))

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
    // Nuxt lets an env variable set only a key that is already there: the
    // options left out are there as null, and count as not given
    runtimeConfig.public.smartState = {
      defaults: { ...unset(DEFAULTS), ...options.defaults, ...current.defaults },
      cookie: { ...unset(COOKIE), ...options.cookie, ...current.cookie },
      prefix: current.prefix ?? options.prefix ?? ''
    }

    const resolver = createResolver(import.meta.url)
    const composable = resolver.resolve(options.lite ? './runtime/lite' : './runtime/useSmartState')
    // Aliased: Nuxt ships its own (server-oriented) useState.
    addImports([
      { name: 'useSmartState', from: composable },
      ...[
        'useSmartSelector',
        'useSmartHydrated',
        'cookieStorage',
        'getSmartState',
        'setSmartState',
        'resetSmartState',
        'clearSmartState',
        'clearSmartStates',
        'subscribeSmartState',
        'declareSmartState',
        'pauseSmartStates',
        'resumeSmartStates',
        'refreshStorage',
        ...(options.lite
          ? []
          : ['loadSmartState', 'omit', 'pick', 'migrations', 'throttle', 'shallowEqual', 'fallbackStorage'])
      ].map((name) => ({ name, from: composable })),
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
