// Type-level checks: `tsc --noEmit -p .` fails on any unused @ts-expect-error.
import { createSmartState, getSmartState, readSmartCookie, setSmartState, subscribeSmartState, type SmartState } from '../src/index'

declare module '../src/index' {
  interface SmartStateRegistry {
    __coreCart: { items: string[] }
  }
}

export function coreTypes(cookie: string): void {
  const cart: SmartState<{ items: string[] }> = createSmartState({ items: [] as string[] }, {
    persist: true,
    storageKey: '__coreCart',
    version: 2,
    migrate: (old) => ({ items: (old as { list: string[] }).list })
  })
  cart.set((current) => ({ items: [...current.items, 'x'] }))
  // @ts-expect-error not a cart
  cart.set({ list: [] })
  // @ts-expect-error persist needs a storageKey
  createSmartState(0, { persist: true })
  // @ts-expect-error ttl only exists alongside persist
  createSmartState(0, { ttl: 5 })

  const fromRegistry: { items: string[] } | undefined = getSmartState('__coreCart')
  // @ts-expect-error a registered key reads as its registered type
  const wrong: number | undefined = getSmartState('__coreCart')
  setSmartState('__coreCart', (current) => ({ items: [...current.items] }))
  subscribeSmartState('__coreCart', (value) => void value.items.length)
  const fromCookie: { items: string[] } | undefined = readSmartCookie(cookie, '__coreCart')
  void [fromRegistry, wrong, fromCookie]
}
