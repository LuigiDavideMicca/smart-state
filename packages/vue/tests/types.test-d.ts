// Type-level checks: `tsc --noEmit -p .` fails on any unused @ts-expect-error.
import { computed, ref, type Ref } from 'vue'
import { readSmartCookie, useState } from '../src/index'

declare module '../src/index' {
  interface SmartStateRegistry {
    __vueTheme: 'light' | 'dark'
  }
}

export function vueTypes(cookie: string): void {
  const [theme, setTheme, controls] = useState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme' })
  const asRef: Ref<'light' | 'dark'> = theme
  setTheme('dark')
  setTheme((current) => (current === 'light' ? 'dark' : 'light'))
  // @ts-expect-error not a theme
  setTheme('blue')
  controls.flush()
  // the storage key can be reactive: a ref, a computed or a getter
  const user = ref('ada')
  useState(0, { persist: true, storageKey: computed(() => `count:${user.value}`) })
  useState(0, { persist: true, storageKey: () => `count:${user.value}` })
  const fromCookie: 'light' | 'dark' | undefined = readSmartCookie(cookie, '__vueTheme')
  // @ts-expect-error a registered key reads as its registered type
  const wrong: number | undefined = readSmartCookie(cookie, '__vueTheme')
  void [asRef, fromCookie, wrong]
}
