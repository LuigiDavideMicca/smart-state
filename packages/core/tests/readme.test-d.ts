// The README's examples, type-checked as written (`tsc --noEmit -p .`).
import {
  clearSmartState,
  cookieStorage,
  createSmartState,
  readSmartCookie,
  setSmartState,
  subscribeSmartState
} from '../src/index'

export function quickStart(request: Request): void {
  const theme = createSmartState<'light' | 'dark'>('light', {
    persist: true,
    storageKey: 'theme',
    syncTabs: true
  })
  const stop = theme.subscribe((value) => {
    document.documentElement.dataset.theme = value
  })
  theme.set((current) => (current === 'light' ? 'dark' : 'light'))
  const now: 'light' | 'dark' = theme.get()

  setSmartState('theme', 'dark')
  clearSmartState('token')
  const stopTheme = subscribeSmartState<'light' | 'dark'>('theme', (value) => console.log(value))

  const cookieTheme = createSmartState('light', { persist: true, storageKey: 'theme', storage: cookieStorage() })
  const initial: 'light' | 'dark' = readSmartCookie<'light' | 'dark'>(request.headers.get('cookie'), 'theme') ?? 'light'
  void [stop, now, stopTheme, cookieTheme, initial]
}
