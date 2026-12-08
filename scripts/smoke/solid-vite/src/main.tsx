import { render } from 'solid-js/web'
import { createSmartState, getSmartState } from '@smart-state/solid'

declare module '@smart-state/solid' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

function App() {
  const [theme, setTheme, { reset }] = createSmartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: 'broadcast' })
  const typed: 'light' | 'dark' | undefined = getSmartState('theme')
  void typed
  return (
    <>
      <button onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>{theme()}</button>
      <button onClick={reset}>reset</button>
    </>
  )
}

render(() => <App />, document.getElementById('root')!)
