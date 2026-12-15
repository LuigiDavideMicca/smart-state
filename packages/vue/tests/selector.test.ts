// useSmartSelector and the by-key API in Vue.
import { effectScope, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { setSmartState, useSmartSelector, useState } from '../src/index'

describe('useSmartSelector', () => {
  it('useSmartSelector updates only when the slice changes', async () => {
    const scope = effectScope()
    const [, set] = scope.run(() =>
      useState({ user: { name: 'Ada' }, clicks: 0 }, { persist: true, storageKey: 'sel-1' })
    )!
    const name = scope.run(() => useSmartSelector<{ user: { name: string } }, string | undefined>('sel-1', (v) => v?.user.name))!
    expect(name.value).toBe('Ada')
    const before = name.value
    set((v) => ({ ...v, clicks: v.clicks + 1 }))
    await nextTick()
    expect(name.value).toBe(before)
    set((v) => ({ ...v, user: { name: 'Grace' } }))
    await nextTick()
    expect(name.value).toBe('Grace')
    scope.stop()
  })

  it('follows a reactive key', async () => {
    const scope = effectScope()
    scope.run(() => {
      useState('one', { persist: true, storageKey: 'sel-a' })
      useState('two', { persist: true, storageKey: 'sel-b' })
    })
    const key = ref('sel-a')
    const value = scope.run(() => useSmartSelector<string, string | undefined>(key, (v) => v))!
    expect(value.value).toBe('one')
    key.value = 'sel-b'
    await nextTick()
    expect(value.value).toBe('two')
    scope.stop()
  })
})

describe('by key', () => {
  it('setSmartState from outside updates a mounted useState', async () => {
    const scope = effectScope()
    const [state] = scope.run(() => useState('a', { persist: true, storageKey: 'bykey-1' }))!
    setSmartState('bykey-1', 'from outside')
    await nextTick()
    expect(state.value).toBe('from outside')
    expect(localStorage.getItem('bykey-1')).toBe('"from outside"')
    scope.stop()
  })
})
