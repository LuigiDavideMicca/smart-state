// The lite engine, alone in its page: vitest gives each file its own modules
// and nothing here creates a state through the main entry.
import { createSmartState, getSmartState, setSmartState } from '@smart-state/core/lite'
import { beforeEach, expect, it, vi } from 'vitest'

const engine = () =>
  (globalThis as unknown as Record<symbol, { full: boolean }>)[Symbol.for('@smart-state/core@1.1')]!
beforeEach(() => localStorage.clear())

it('persists, shares by key, follows tabs and reads by key', () => {
  localStorage.setItem('n', JSON.stringify({ __vss: 1, value: '5', v: 2 }))
  const a = createSmartState(0, { persist: true, storageKey: 'n', syncTabs: true })
  const b = createSmartState(0, { persist: true, storageKey: 'n', syncTabs: true })
  expect(a.get()).toBe(5)
  const heard: number[] = []
  b.subscribe((n) => heard.push(n))
  a.set((n) => n + 1)
  expect(localStorage.getItem('n')).toBe('6')
  window.dispatchEvent(new StorageEvent('storage', { key: 'n', newValue: '9', storageArea: localStorage }))
  expect(heard).toEqual([6, 9])
  a.clear()
  expect([b.get(), localStorage.getItem('n')]).toEqual([0, null])
  a.set(3)
  a.destroy(); b.destroy()
  expect(getSmartState('n')).toBe(3)
  setSmartState('n', 4)
  expect(localStorage.getItem('n')).toBe('4')
  expect(engine().full).toBe(false)
})

it('an expired entry of the full engine is not brought back', () => {
  localStorage.setItem('e', JSON.stringify({ __vss: 1, value: '5', expires: 1 }))
  expect(createSmartState(0, { persist: true, storageKey: 'e' }).get()).toBe(0)
})

it('says which options it ignores, and refuses an async storage', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  createSmartState(0, { persist: true, storageKey: 'w', ttl: 5 } as never)
  expect(String(warn.mock.calls[0])).toContain('ttl needs the full entry')
  const onError = vi.fn()
  const storage = { getItem: async () => '1', setItem: async () => {}, removeItem: async () => {} }
  createSmartState(0, { persist: true, storageKey: 'as', storage, onError } as never).get()
  expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('full entry') }), 'read')
  warn.mockRestore()
})
