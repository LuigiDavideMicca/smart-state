import { createElement, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useSmartState } from '@smart-state/react'
import { optionsFromQuery, type Harness } from './options'

const errors: Harness['errors'] = []
const { initial, options } = optionsFromQuery(errors)
let latest: unknown
function App() {
  const [value, set, controls] = useSmartState(initial, options)
  latest = value
  useEffect(() => {
    window.harness = { get: () => latest, set: (next) => flushSync(() => set(next)), flush: controls.flush, hydrated: controls.hydrated, errors }
  })
  return createElement('p', null, JSON.stringify(value))
}
flushSync(() => createRoot(document.getElementById('app')!).render(createElement(App)))
