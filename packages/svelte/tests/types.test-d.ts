// Type-level checks: `tsc --noEmit -p .` fails on any unused @ts-expect-error.
import type { Readable, Writable } from 'svelte/store'
import { getSmartState, readSmartCookie, setSmartState, smartState, type SmartState } from '../src/index'

declare module '../src/index' {
  interface SmartStateRegistry {
    __svelteTheme: 'light' | 'dark'
  }
}

export function svelteTypes(cookie: string): void {
  const theme: SmartState<'light' | 'dark'> = smartState<'light' | 'dark'>('light', {
    persist: true,
    storageKey: '__svelteTheme'
  })
  theme.current = 'dark'
  // @ts-expect-error not a theme
  theme.current = 'blue'
  theme.set((current) => (current === 'light' ? 'dark' : 'light'))
  // a Svelte store, readable and writable
  const readable: Readable<'light' | 'dark'> = theme
  const writable: Writable<'light' | 'dark'> = theme
  // @ts-expect-error ttl only exists alongside persist
  smartState(0, { ttl: 1000 })

  const fromRegistry: 'light' | 'dark' | undefined = getSmartState('__svelteTheme')
  // @ts-expect-error a registered key reads as its registered type
  const wrong: number | undefined = getSmartState('__svelteTheme')
  setSmartState('__svelteTheme', 'dark')
  const cookieTheme: 'light' | 'dark' | undefined = readSmartCookie(cookie, '__svelteTheme')
  void [readable, writable, fromRegistry, wrong, cookieTheme]
}
