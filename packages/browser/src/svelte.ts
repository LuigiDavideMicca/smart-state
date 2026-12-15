import { smartState } from '@smart-state/svelte'
import { optionsFromQuery, type Harness } from './options'

const errors: Harness['errors'] = []
const { initial, options } = optionsFromQuery(errors)
const state = smartState(initial, options)
const out = document.getElementById('app')!
state.subscribe((value) => (out.textContent = JSON.stringify(value)))
window.harness = {
  get: () => state.current,
  set: (next) => state.set(next),
  flush: state.flush,
  hydrated: state.hydrated,
  errors
}
