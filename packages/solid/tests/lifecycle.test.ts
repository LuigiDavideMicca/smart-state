// Hydration, destroy() and a reactive storage key.
import { createRenderEffect, createRoot, createSignal, sharedConfig } from 'solid-js'
import { peekSmartState } from '@smart-state/core/internal'
import { afterEach, describe, expect, it } from 'vitest'
import { createSmartState } from '../src/index'

const hydration = sharedConfig as { context?: unknown }
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))
afterEach(() => {
  hydration.context = undefined
  localStorage.clear()
})

describe('solid lifecycle', () => {
  it('hydration shows the initial value then the stored one', async () => {
    localStorage.setItem('solid-h1', '"stored"')
    const seen: string[] = []
    hydration.context = { id: '0' }
    const dispose = createRoot((dispose) => {
      const [value] = createSmartState('initial', { persist: true, storageKey: 'solid-h1' })
      // what the DOM is updated by: render effects run before onMount
      createRenderEffect(() => seen.push(value()))
      return dispose
    })
    hydration.context = undefined
    await tick()
    expect(seen[0]).toBe('initial')
    expect(seen[seen.length - 1]).toBe('stored')
    dispose()
  })

  it('a set before mount while hydrating persists', async () => {
    localStorage.setItem('solid-h2', '"stored"')
    hydration.context = { id: '0' }
    let read!: () => string
    const dispose = createRoot((dispose) => {
      const [value, set] = createSmartState('initial', { persist: true, storageKey: 'solid-h2' })
      read = value
      set('mine')
      return dispose
    })
    hydration.context = undefined
    await tick()
    expect(read()).toBe('mine')
    expect(localStorage.getItem('solid-h2')).toBe('"mine"')
    dispose()
  })

  it('destroy outside an owner releases the key', () => {
    const [, set, controls] = createSmartState('a', { persist: true, storageKey: 'solid-free' })
    set('b')
    expect(peekSmartState('solid-free')).toBe('b')
    controls.destroy()
    expect(peekSmartState('solid-free')).toBeUndefined()
    expect(localStorage.getItem('solid-free')).toBe('"b"')
  })

  it('an accessor key re-binds', () => {
    localStorage.setItem('solid-k1', '"one"')
    localStorage.setItem('solid-k2', '"two"')
    const [key, setKey] = createSignal('solid-k1')
    const seen: string[] = []
    const dispose = createRoot((dispose) => {
      const [value, set] = createSmartState('x', { persist: true, storageKey: key })
      createRenderEffect(() => seen.push(value()))
      setKey('solid-k2')
      set('edited')
      return dispose
    })
    expect(seen).toContain('one')
    expect(seen[seen.length - 1]).toBe('edited')
    expect(localStorage.getItem('solid-k1')).toBe('"one"')
    expect(localStorage.getItem('solid-k2')).toBe('"edited"')
    dispose()
  })
})
