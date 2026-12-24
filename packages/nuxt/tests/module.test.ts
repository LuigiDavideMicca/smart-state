// The Nuxt module: runtime config and auto-imports.
import { describe, expect, it, vi } from 'vitest'

const imports: Array<{ name: string; type?: boolean }> = []
vi.mock('@nuxt/kit', () => ({
  defineNuxtModule: (definition: unknown) => definition,
  createResolver: () => ({ resolve: (path: string) => path }),
  addImports: (entries: Array<{ name: string; type?: boolean }>) => void imports.push(...entries)
}))

describe('module', () => {
  it('module registers auto-imports and the runtime config', async () => {
    const definition = (await import('../src/module')).default as unknown as {
      setup: (options: object, nuxt: { options: { runtimeConfig: Record<string, unknown> } }) => void
    }
    const nuxt = { options: { runtimeConfig: { public: {} } as Record<string, unknown> } }
    definition.setup({ defaults: { syncTabs: true } }, nuxt)
    const names = imports.filter((entry) => !entry.type).map((entry) => entry.name)
    expect(names).toEqual(expect.arrayContaining(['useSmartState', 'useSmartSelector', 'cookieStorage', 'useCookieStorage']))
    expect((nuxt.options.runtimeConfig.public as { smartState: { defaults: unknown } }).smartState.defaults).toMatchObject({
      syncTabs: true,
      // there, so NUXT_PUBLIC_SMART_STATE_DEFAULTS_TTL has something to set
      ttl: null
    })
    expect(names).toEqual(expect.arrayContaining(['getSmartState', 'setSmartState', 'useSmartHydrated']))
  })
})
