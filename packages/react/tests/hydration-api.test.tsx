// The hydration API in React: useSmartHydrated, and controls.hydrated().
import { act, render, renderHook, waitFor } from '@testing-library/react'
import type { AsyncStorageLike } from '@smart-state/core'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { useSmartHydrated, useSmartState } from '../src/index'

let counter = 0
const freshKey = (): string => `react-hydration-${++counter}`

const slow = (seed: Record<string, string>): AsyncStorageLike => {
  const map = new Map(Object.entries(seed))
  const later = <T,>(value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), 10))
  return {
    getItem: (key) => later(map.get(key) ?? null),
    setItem: (key, value) => later(void map.set(key, value)),
    removeItem: (key) => later(void map.delete(key))
  }
}

describe('useSmartHydrated', () => {
  it('useSmartHydrated flips after async hydration', async () => {
    const key = freshKey()
    const storage = slow({ [key]: '"stored"' })
    function View() {
      const [value] = useSmartState('initial', { persist: true, storageKey: key, storage })
      const hydrated = useSmartHydrated(key)
      return <p>{hydrated ? `ready:${value}` : 'loading'}</p>
    }
    const { container } = render(<View />)
    expect(container.textContent).toBe('loading')
    await waitFor(() => expect(container.textContent).toBe('ready:stored'))
  })

  it('is false on the server and while hydrating', async () => {
    const key = freshKey()
    localStorage.setItem(key, '"stored"')
    function View() {
      useSmartState('initial', { persist: true, storageKey: key })
      return <p>{useSmartHydrated(key) ? 'ready' : 'loading'}</p>
    }
    const html = renderToString(<View />)
    expect(html).toContain('loading')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const errors: unknown[] = []
    await act(async () => {
      hydrateRoot(container, <View />, { onRecoverableError: (error) => void errors.push(error) })
    })
    expect(errors).toEqual([])
    await waitFor(() => expect(container.textContent).toBe('ready'))
    container.remove()
  })

  it('controls expose hydrated()', () => {
    const key = freshKey()
    const { result } = renderHook(() => useSmartState(0, { persist: true, storageKey: key }))
    expect(result.current[2].hydrated()).toBe(true)
  })
})
