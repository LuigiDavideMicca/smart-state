// connectDevtools: every keyed change as an action in the Redux DevTools
// extension, and time travel back into the states.
import { createSmartState } from '@smart-state/core'
import { connectDevtools } from '@smart-state/core/devtools'
import { afterEach, describe, expect, it } from 'vitest'

interface Sent {
  action: { type: string }
  state: Record<string, unknown>
}

function fakeExtension() {
  const sent: Sent[] = []
  let listener: ((message: { type: string; payload?: { type: string }; state?: string }) => void) | undefined
  let inits = 0
  const connection = {
    init: () => void inits++,
    send: (action: { type: string }, state: Record<string, unknown>) => void sent.push({ action, state: { ...state } }),
    subscribe: (fn: typeof listener) => {
      listener = fn
      return () => (listener = undefined)
    },
    unsubscribe: () => (listener = undefined)
  }
  ;(window as unknown as Record<string, unknown>).__REDUX_DEVTOOLS_EXTENSION__ = { connect: () => connection }
  return {
    sent,
    inits: () => inits,
    jump: (state: Record<string, unknown>) =>
      listener?.({ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: JSON.stringify(state) })
  }
}

let disconnect: (() => void) | undefined
afterEach(() => {
  disconnect?.()
  delete (window as unknown as Record<string, unknown>).__REDUX_DEVTOOLS_EXTENSION__
})

describe('connectDevtools', () => {
  it('sends an action per keyed set', () => {
    const extension = fakeExtension()
    disconnect = connectDevtools()
    const theme = createSmartState('light', { persist: true, storageKey: 'dev-theme' })
    theme.set('dark')
    expect(extension.inits()).toBe(1)
    expect(extension.sent[extension.sent.length - 1]).toEqual({ action: { type: 'set dev-theme' }, state: { 'dev-theme': 'dark' } })
    theme.destroy()
  })

  it('time travel sets the values back', () => {
    const extension = fakeExtension()
    disconnect = connectDevtools()
    const count = createSmartState(0, { persist: true, storageKey: 'dev-count' })
    count.set(1)
    count.set(2)
    const before = extension.sent.length
    extension.jump({ 'dev-count': 1 })
    expect(count.get()).toBe(1)
    expect(extension.sent.length).toBe(before)
    count.destroy()
  })

  it('no extension, no error', () => {
    disconnect = connectDevtools()
    const state = createSmartState(0, { persist: true, storageKey: 'dev-none' })
    expect(() => state.set(1)).not.toThrow()
    state.destroy()
  })

  it('filter by keys', () => {
    const extension = fakeExtension()
    disconnect = connectDevtools({ keys: ['dev-shown'] })
    const shown = createSmartState(0, { persist: true, storageKey: 'dev-shown' })
    const hidden = createSmartState(0, { persist: true, storageKey: 'dev-hidden' })
    hidden.set(1)
    shown.set(1)
    expect(extension.sent.map(({ action }) => action.type)).toEqual(['set dev-shown'])
    shown.destroy()
    hidden.destroy()
  })
})
