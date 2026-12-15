// partialize: persist only part of an object, restore it over the defaults.
import { createSmartState } from '@smart-state/core'
import { expect, it } from 'vitest'

let counter = 0
const freshKey = (): string => `partialize-${++counter}`

interface Form {
  name: string
  draft: string
}

it('partialize stores only the picked fields', () => {
  const key = freshKey()
  const state = createSmartState<Form>({ name: '', draft: '' }, {
    persist: true,
    storageKey: key,
    partialize: ({ name }) => ({ name })
  })
  state.set({ name: 'Ada', draft: 'unsent' })
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ name: 'Ada' })
  state.destroy()
})

it('partialize restores over defaults', () => {
  const key = freshKey()
  localStorage.setItem(key, JSON.stringify({ name: 'Ada' }))
  const state = createSmartState<Form>({ name: '', draft: 'default draft' }, {
    persist: true,
    storageKey: key,
    partialize: ({ name }) => ({ name })
  })
  expect(state.get()).toEqual({ name: 'Ada', draft: 'default draft' })
  state.destroy()
})
