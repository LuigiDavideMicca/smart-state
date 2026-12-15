import { createSmartState } from '@smart-state/core'
import { optionsFromQuery, type Harness } from './options'

const errors: Harness['errors'] = []
const { initial, options } = optionsFromQuery(errors)
const state = createSmartState(initial, options)
const out = document.getElementById('app')!
state.subscribe((value) => (out.textContent = JSON.stringify(value)))
out.textContent = JSON.stringify(state.get())
window.harness = { get: state.get, set: state.set, flush: state.flush, hydrated: state.hydrated, errors }
