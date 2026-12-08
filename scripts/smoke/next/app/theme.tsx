'use client'
import { cookieStorage, useSmartState } from '@smart-state/react'

export type Theme = 'light' | 'dark'

export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useSmartState<Theme>(initial, { persist: true, storageKey: 'theme', storage: cookieStorage() })
  return <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme}</button>
}
