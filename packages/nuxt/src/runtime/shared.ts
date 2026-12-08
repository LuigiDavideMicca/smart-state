import type { CookieStorageOptions, StorageLike, UseStateOptions } from '@smart-state/vue'

export const isServer = import.meta.server ?? typeof window === 'undefined'

/** Storages the server reads from the request too, so the server render already shows the stored value. */
const serverReadable = new WeakSet<StorageLike>()

export const markServerReadable = <S extends StorageLike>(storage: S): S => {
  serverReadable.add(storage)
  return storage
}

export const isServerReadable = (storage: StorageLike | undefined): boolean =>
  storage !== undefined && serverReadable.has(storage)

/** The options every `useSmartState` call starts from: the serializable ones. */
export type SmartStateDefaults = Pick<
  UseStateOptions<unknown>,
  'persist' | 'storageType' | 'syncTabs' | 'ttl' | 'writeDebounce' | 'hydrate' | 'deepWatch' | 'shallow'
> & { mergeDefaults?: boolean }

/** The module options, as `smartState` in nuxt.config (public runtime config at runtime). */
export interface SmartStateConfig {
  /** Defaults for every `useSmartState` call; the call's own options win. */
  defaults?: SmartStateDefaults
  /** Defaults for every `useCookieStorage()`; the call's own options win. */
  cookie?: CookieStorageOptions
}

/** The module options from the app's runtime config, or none outside a Nuxt app. */
export const configOf = (nuxtApp: unknown): SmartStateConfig => {
  const config = (nuxtApp as { $config?: { public?: { smartState?: SmartStateConfig } } } | undefined)
    ?.$config?.public?.smartState
  return config ?? {}
}
