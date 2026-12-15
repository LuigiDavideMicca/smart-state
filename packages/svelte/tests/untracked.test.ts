// .current read or set where no effect tracks it (event handlers, scripts):
// the store stays in memory for a while, so reads do not re-decode and
// writeDebounce applies.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { smartState } from '../src/index'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('untracked use', () => {
  it('100 untracked reads cost one getItem', () => {
    localStorage.setItem('untracked-read', '{"n":1}')
    const getItem = vi.spyOn(localStorage, 'getItem')
    const state = smartState({ n: 0 }, { persist: true, storageKey: 'untracked-read' })
    for (let i = 0; i < 100; i++) expect(state.current).toEqual({ n: 1 })
    expect(getItem.mock.calls.filter(([key]) => key === 'untracked-read')).toHaveLength(1)
  })

  it('writeDebounce coalesces sets without subscribers', () => {
    vi.useFakeTimers()
    const setItem = vi.spyOn(localStorage, 'setItem')
    const draft = smartState('', { persist: true, storageKey: 'untracked-draft', writeDebounce: 300 })
    for (let i = 1; i <= 10; i++) draft.current = 'x'.repeat(i)
    expect(setItem.mock.calls.filter(([key]) => key === 'untracked-draft')).toHaveLength(0)
    vi.advanceTimersByTime(300)
    expect(setItem.mock.calls.filter(([key]) => key === 'untracked-draft')).toHaveLength(1)
    expect(localStorage.getItem('untracked-draft')).toBe(JSON.stringify('x'.repeat(10)))
  })
})
