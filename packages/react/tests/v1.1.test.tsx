// What 1.1 fixed and added in the React binding.
import { act, render, renderHook } from '@testing-library/react'
import { resetStores } from '@smart-state/core/internal'
import { beforeEach, expect, it, vi } from 'vitest'
import { shallowEqual, useSmartHydrated, useSmartSelector, useSmartState } from '../src/index'

beforeEach(() => {
  resetStores()
  localStorage.clear()
})
const options = (storageKey: string) => ({ persist: true as const, storageKey })

it('two components on one key mounted together are one state: a write is read once', () => {
  const parse = vi.fn((value: unknown) => value as number)
  const View = () => <>{useSmartState(0, { ...options('two'), syncTabs: true, parse })[0]}</>
  localStorage.setItem('two', '1')
  const { container } = render(<><View /><View /></>)
  expect(container.textContent).toBe('11')
  parse.mockClear()
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'two', newValue: '2', storageArea: localStorage })))
  expect(container.textContent).toBe('22')
  expect(parse).toHaveBeenCalledTimes(1)
})

it('a selector and the hydration status are right in the first client render', () => {
  localStorage.setItem('first', '{"n":7}')
  const seen: unknown[] = []
  const Owner = () => (useSmartState({ n: 0 }, options('first')), null)
  const Slice = () => {
    seen.push([useSmartSelector<{ n: number }, unknown>('first', (v) => v?.n), useSmartHydrated('first')])
    return null
  }
  render(<><Owner /><Slice /></>)
  expect(seen[0]).toEqual([7, true])
})

it('turning persist off keeps the value on screen, and reset still knows the initial one', () => {
  const hook = renderHook(({ on }) => useSmartState('a', on ? options('off') : {}), { initialProps: { on: true } })
  act(() => hook.result.current[1]('b'))
  hook.rerender({ on: false })
  expect(hook.result.current[0]).toBe('b')
  act(() => hook.result.current[1]('c'))
  expect(localStorage.getItem('off')).toBe('"b"')
  act(() => hook.result.current[2].reset())
  expect(hook.result.current[0]).toBe('a')
})

it('shallowEqual spares a render to a selector that builds an object', () => {
  const owner = renderHook(() => useSmartState({ a: 1, b: 1 }, options('eq')))
  let renders = 0
  renderHook(() => {
    renders++
    return useSmartSelector<{ a: number }, unknown>('eq', (v) => ({ a: v?.a }), shallowEqual)
  })
  const before = renders
  act(() => owner.result.current[1]({ a: 1, b: 2 }))
  expect(renders).toBe(before)
})
