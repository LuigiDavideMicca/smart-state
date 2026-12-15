import { createRenderEffect, createRoot } from 'solid-js'
import { createSmartState } from '@smart-state/solid'
import { optionsFromQuery, type Harness } from './options'

const errors: Harness['errors'] = []
const { initial, options } = optionsFromQuery(errors)
createRoot(() => {
  const [value, set, controls] = createSmartState(initial, options)
  const out = document.getElementById('app')!
  createRenderEffect(() => (out.textContent = JSON.stringify(value())))
  window.harness = { get: value, set, flush: controls.flush, hydrated: controls.hydrated, errors }
})
