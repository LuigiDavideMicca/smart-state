import { render } from 'solid-js/web'
import { createSmartSelector, createSmartState, getSmartState } from '@smart-state/solid'
import { createSmartState as createLite } from '@smart-state/solid/lite'

declare module '@smart-state/solid' {
  interface SmartStateRegistry {
    theme: 'light' | 'dark'
  }
}

function App() {
  const [theme, setTheme, { reset }] = createSmartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: 'broadcast' })
  const typed: 'light' | 'dark' | undefined = getSmartState('theme')
  void typed
  const [side] = createLite('left', { persist: true, storageKey: 'side' })
  const length = createSmartSelector('theme', (value) => value?.length ?? 0)
  return (
    <>
      <button onClick={() => setTheme(theme() === 'light' ? 'dark' : 'light')}>{theme()}</button>
      <p>{side()}{length()}</p>
      <button onClick={reset}>reset</button>
    </>
  )
}

render(() => <App />, document.getElementById('root')!)
