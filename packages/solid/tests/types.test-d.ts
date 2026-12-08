// Type-level checks: `tsc --noEmit -p .` fails on any unused @ts-expect-error.
import type { Accessor } from 'solid-js'
import { createSmartState, getSmartState, readSmartCookie, setSmartState } from '../src/index'

declare module '../src/index' {
  interface SmartStateRegistry {
    __solidTheme: 'light' | 'dark'
  }
}

export function solidTypes(cookie: string): void {
  const [theme, setTheme, controls] = createSmartState<'light' | 'dark'>('light', {
    persist: true,
    storageKey: '__solidTheme'
  })
  const accessor: Accessor<'light' | 'dark'> = theme
  setTheme('dark')
  setTheme((current) => (current === 'light' ? 'dark' : 'light'))
  // @ts-expect-error not a theme
  setTheme('blue')
  controls.reset()
  // @ts-expect-error ttl only exists alongside persist
  createSmartState(0, { ttl: 1000 })

  const fromRegistry: 'light' | 'dark' | undefined = getSmartState('__solidTheme')
  // @ts-expect-error a registered key reads as its registered type
  const wrong: number | undefined = getSmartState('__solidTheme')
  setSmartState('__solidTheme', (current) => (current === 'light' ? 'dark' : 'light'))
  const cookieTheme: 'light' | 'dark' | undefined = readSmartCookie(cookie, '__solidTheme')
  void [accessor, fromRegistry, wrong, cookieTheme]
}
