// The README's examples, type-checked (the component's script, as written).
import { smartState } from '../src/index'

export function quickStart(): void {
  const theme = smartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: true })
  theme.current = theme.current === 'light' ? 'dark' : 'light'
  const onclick: () => void = theme.reset
  const draft = smartState('', { persist: true, storageKey: 'draft', writeDebounce: 300 })
  const token = smartState('', { persist: true, storageKey: 'token', ttl: 15 * 60_000 })
  void [onclick, draft, token]
}
