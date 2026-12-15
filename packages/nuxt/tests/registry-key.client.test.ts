// One shared Nuxt state per storage and key: the same key on localStorage
// and on sessionStorage are two states.
import { beforeEach, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { resetNuxtApp } from './nuxt-app'
import { useSmartState } from '../src/runtime/useSmartState'

beforeEach(() => {
  resetNuxtApp()
  localStorage.clear()
  sessionStorage.clear()
})

it('same key, different storageType are two states', async () => {
  const scope = effectScope()
  const [local, setLocal] = scope.run(() => useSmartState('l', { persist: true, storageKey: 'twin' }))!
  const [session] = scope.run(() => useSmartState('s', { persist: true, storageKey: 'twin', storageType: 'session' }))!
  expect(local.value).toBe('l')
  expect(session.value).toBe('s')
  setLocal('local edit')
  await nextTick()
  expect(session.value).toBe('s')
  expect(localStorage.getItem('twin')).toBe('"local edit"')
  expect(sessionStorage.getItem('twin')).toBeNull()
  scope.stop()
})

it('each gets its own payload slot', async () => {
  const { payload } = await import('./nuxt-app')
  const scope = effectScope()
  const [, setLocal] = scope.run(() => useSmartState('l', { persist: true, storageKey: 'slot' }))!
  const [, setSession] = scope.run(() => useSmartState('s', { persist: true, storageKey: 'slot', storageType: 'session' }))!
  setLocal('local')
  setSession('session')
  await nextTick()
  expect(payload.get('smart-state:slot')?.value).toBe('local')
  expect(payload.get('smart-state:session:slot')?.value).toBe('session')
  scope.stop()
})
