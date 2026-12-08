// Stand-in for Nuxt's `#app` (aliased in vitest.config.ts): payload state,
// a nuxtApp with isHydrating and hooks, and the current request event.
import { computed, ref, shallowReactive, type Ref } from 'vue'

export const payload = shallowReactive(new Map<string, Ref<unknown>>())

type Hook = () => void
/** Callbacks registered with the Vue app's onUnmount, as Nuxt's vueApp keeps them. */
export const unmountHooks: Hook[] = []
const createNuxtApp = (isHydrating: boolean, prerendered = false, smartState?: unknown) => {
  const hooks = new Map<string, Hook[]>()
  return {
    isHydrating,
    $config: { public: { smartState } },
    vueApp: { onUnmount: (hook: Hook) => void unmountHooks.push(hook) },
    payload: prerendered ? { prerenderedAt: Date.now() } : {},
    hooks: {
      hookOnce: (name: string, hook: Hook) => {
        hooks.set(name, [...(hooks.get(name) ?? []), hook])
      },
      callHook: (name: string) => {
        const pending = hooks.get(name) ?? []
        hooks.delete(name)
        pending.forEach((hook) => hook())
      }
    }
  }
}

let nuxtApp = createNuxtApp(false)
let requestEvent: unknown

export const resetNuxtApp = ({
  hydrating = false,
  prerendered = false,
  event,
  smartState
}: { hydrating?: boolean; prerendered?: boolean; event?: unknown; smartState?: unknown } = {}) => {
  payload.clear()
  unmountHooks.length = 0
  nuxtApp = createNuxtApp(hydrating, prerendered, smartState)
  requestEvent = event
}

/** Ends hydration the way Nuxt does once the root suspense resolves. */
export const finishHydration = () => {
  nuxtApp.isHydrating = false
  nuxtApp.hooks.callHook('app:suspense:resolve')
}

export const seed = (key: string, value: unknown) => {
  payload.set(`smart-state:${key}`, ref(value))
}

export const useNuxtApp = () => nuxtApp

export const tryUseNuxtApp = () => nuxtApp

export const useRequestEvent = () => requestEvent

// like Nuxt's: a ref onto the payload entry, which exists only once set; init
// runs whenever the value is undefined
export const useState = (key: string, init?: () => unknown) => {
  const state = computed({
    get: () => payload.get(key)?.value,
    set: (next) => {
      const entry = payload.get(key)
      if (entry) entry.value = next
      else payload.set(key, ref(next))
    }
  })
  if (state.value === undefined && init) state.value = init()
  return state
}
