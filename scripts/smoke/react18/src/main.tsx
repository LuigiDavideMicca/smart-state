import { createRoot } from 'react-dom/client'
import { getSmartState, useSmartSelector, useSmartState } from '@smart-state/react'
import { useSmartState as useLiteState } from '@smart-state/react/lite'
import { urlStorage } from '@smart-state/core/url'
import { readSmartCookie } from '@smart-state/react/server'
// the old name still works, and its registry augmentation still types the keys
import { useSmartState as useLegacy } from 'smart-state'
import { cookieStorage } from 'smart-state/server'

declare module 'smart-state' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

const typed: 'light' | 'dark' | undefined = getSmartState('theme')
// @ts-expect-error registered through the old module name: not a number
const wrong: number | undefined = getSmartState('theme')
const fromCookie: 'light' | 'dark' | undefined = readSmartCookie(document.cookie, 'theme')
void [typed, wrong, fromCookie, cookieStorage]

function App() {
  const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: true })
  const [count, setCount, { reset }] = useLegacy(0, { persist: true, storageKey: 'count' })
  const [tab] = useLiteState('home', { persist: true, storageKey: 'tab', storage: urlStorage() })
  const length = useSmartSelector('theme', (value) => value?.length ?? 0)
  return (
    <main>
      <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme}</button>
      <button onClick={() => setCount((n) => n + 1)}>{count}</button>
      <button onClick={reset}>reset</button>
      <p>{length}{tab}</p>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
