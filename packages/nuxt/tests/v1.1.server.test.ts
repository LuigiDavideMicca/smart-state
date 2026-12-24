// @vitest-environment node
// What 1.1 fixed in the Nuxt module, on the server.
import { beforeEach, expect, it } from 'vitest'
import { omit, useSmartState } from '../src/runtime/useSmartState'
import { memoryStorage } from './helpers'
import { resetNuxtApp } from './nuxt-app'

beforeEach(() => resetNuxtApp())

it('what partialize leaves out never reaches the storage (a cookie) from the server', () => {
  const storage = memoryStorage()
  const [, set, { reset }] = useSmartState(
    { name: '', token: '' },
    { persist: true, storageKey: 'user', storage, partialize: ({ name }) => ({ name }) }
  )
  set({ name: 'Ada', token: 'secret' })
  expect(storage.data.get('user')).toBe('{"name":"Ada"}')
  reset()
  expect(storage.data.get('user')).toBe('{"name":""}')
})

it('omit() does the same', () => {
  const storage = memoryStorage()
  const [state, set] = useSmartState(
    { name: '', token: '' },
    { persist: true, storageKey: 'user', storage, partialize: omit<{ name: string; token: string }>('token') }
  )
  set((user) => ({ ...user, name: 'Ada', token: 'secret' }))
  expect(state.value.token).toBe('secret')
  expect(storage.data.get('user')).toBe('{"name":"Ada"}')
})

it('the prefix goes before the name the server reads and writes', () => {
  resetNuxtApp({ smartState: { prefix: 'app:' } })
  const storage = memoryStorage({ 'app:n': '1' })
  const [n, set] = useSmartState(0, { persist: true, storageKey: 'n', storage })
  expect(n.value).toBe(1)
  set(2)
  expect([...storage.data]).toEqual([['app:n', '2']])
})
