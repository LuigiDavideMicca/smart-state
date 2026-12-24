// A render that never commits must leave nothing behind: no keyed store
// registered for a key nobody subscribed to.
import { render } from '@testing-library/react'
import { StrictMode, Suspense } from 'react'
import { peekSmartState } from '@smart-state/core/internal'
import { describe, expect, it, vi } from 'vitest'
import { useSmartState } from '../src/index'

describe('renders that never commit', () => {
  it('an abandoned render registers no store', async () => {
    const key = `abandoned-${Math.random()}`
    function Suspends(): never {
      useSmartState('initial', { persist: true, storageKey: key })
      throw new Promise(() => {})
    }
    render(
      <Suspense fallback={<p>wait</p>}>
        <Suspends />
      </Suspense>
    )
    // the components of one render share it; the next task finds nothing
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(peekSmartState(key)).toBeUndefined()
  })

  it('StrictMode double render still persists once', () => {
    const key = `strict-${Math.random()}`
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    function View() {
      const [value, set] = useSmartState(0, { persist: true, storageKey: key })
      return <button onClick={() => set(value + 1)}>{value}</button>
    }
    const { getByRole } = render(
      <StrictMode>
        <View />
      </StrictMode>
    )
    getByRole('button').click()
    expect(setItem.mock.calls.filter(([k]) => k === key)).toHaveLength(1)
    expect(localStorage.getItem(key)).toBe('1')
    setItem.mockRestore()
  })
})
