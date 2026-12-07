import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import { useState, type UseStateOptions } from '../src/useState'

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

class FakeChannel {
  static instances: FakeChannel[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  closed = false
  constructor(readonly name: string) {
    FakeChannel.instances.push(this)
  }
  postMessage(data: unknown) {
    for (const other of FakeChannel.instances) {
      if (other === this || other.closed || other.name !== this.name) continue
      other.onmessage?.({ data })
    }
  }
  close() {
    this.closed = true
  }
}

describe('a reactive storageKey', () => {
  it('reads the new key when it changes, and writes there', async () => {
    localStorage.setItem('user-1', '"one"')
    localStorage.setItem('user-2', '"two"')
    const id = ref(1)
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState('none', { persist: true, storageKey: () => `user-${id.value}` })
    )!
    expect(state.value).toBe('one')
    id.value = 2
    expect(state.value).toBe('two')
    state.value = 'two!'
    await nextTick()
    expect(localStorage.getItem('user-2')).toBe('"two!"')
    expect(localStorage.getItem('user-1')).toBe('"one"')
    id.value = 3
    expect(state.value).toBe('none')
    await nextTick()
    // starting from the initial value writes nothing
    expect(localStorage.getItem('user-3')).toBeNull()
    scope.stop()
  })

  it('accepts a ref and a computed', () => {
    localStorage.setItem('a', '1')
    localStorage.setItem('b', '2')
    const key = ref('a')
    const scope = effectScope()
    const [byRef, byComputed] = scope.run(() => [
      useState(0, { persist: true, storageKey: key })[0],
      useState(0, { persist: true, storageKey: computed(() => key.value) })[0]
    ])!
    expect([byRef.value, byComputed.value]).toEqual([1, 1])
    key.value = 'b'
    expect(byRef.value).toBe(2)
    return nextTick().then(() => {
      expect(byComputed.value).toBe(2)
      scope.stop()
    })
  })

  it('a value set right before the switch goes to the old key', async () => {
    const key = ref('k1')
    const scope = effectScope()
    const [state] = scope.run(() => useState(0, { persist: true, storageKey: key }))!
    state.value = 5
    key.value = 'k2'
    await nextTick()
    expect(localStorage.getItem('k1')).toBe('5')
    expect(localStorage.getItem('k2')).toBeNull()
    expect(state.value).toBe(0)
    scope.stop()
  })

  it('flushes a pending debounced write to the old key', async () => {
    const key = ref('d1')
    const scope = effectScope()
    const [state] = scope.run(() => useState('', { persist: true, storageKey: key, writeDebounce: 50 }))!
    state.value = 'draft'
    await nextTick()
    key.value = 'd2'
    expect(localStorage.getItem('d1')).toBe('"draft"')
    await tick(80)
    expect(localStorage.getItem('d2')).toBeNull()
    scope.stop()
  })

  it('leaves the same-tab peers of the old key and joins those of the new one', async () => {
    const key = ref('p1')
    const scope = effectScope()
    const [mover, onP1, onP2] = scope.run(() => [
      useState(0, { persist: true, storageKey: key })[0],
      useState(0, { persist: true, storageKey: 'p1' })[0],
      useState(0, { persist: true, storageKey: 'p2' })[0]
    ])!
    key.value = 'p2'
    onP1.value = 7
    await nextTick()
    expect(mover.value).toBe(0)
    onP2.value = 8
    await nextTick()
    expect(mover.value).toBe(8)
    mover.value = 9
    await nextTick()
    expect([onP1.value, onP2.value]).toEqual([7, 9])
    scope.stop()
  })

  it('follows storage events for the new key only', () => {
    const key = ref('s1')
    const scope = effectScope()
    const [state] = scope.run(() => useState(0, { persist: true, storageKey: key, syncTabs: true }))!
    key.value = 's2'
    const fire = (k: string, v: string) =>
      window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: v, storageArea: localStorage }))
    fire('s1', '4')
    expect(state.value).toBe(0)
    fire('s2', '6')
    expect(state.value).toBe(6)
    scope.stop()
  })

  it('moves to the channel of the new key and closes the old one', () => {
    FakeChannel.instances = []
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const key = ref('b1')
    const scope = effectScope()
    const [state] = scope.run(() => useState(0, { persist: true, storageKey: key, syncTabs: 'broadcast' }))!
    const first = FakeChannel.instances[0]!
    expect(first.name).toBe('vss:b1')
    key.value = 'b2'
    expect(first.closed).toBe(true)
    const second = FakeChannel.instances[1]!
    expect(second.name).toBe('vss:b2')
    new FakeChannel('vss:b1').postMessage('3')
    expect(state.value).toBe(0)
    new FakeChannel('vss:b2').postMessage('5')
    expect(state.value).toBe(5)
    scope.stop()
    expect(second.closed).toBe(true)
  })

  it('moves the ttl timer to the new key', async () => {
    vi.useFakeTimers()
    const key = ref('t1')
    const scope = effectScope()
    const [state] = scope.run(() => useState(0, { persist: true, storageKey: key, ttl: 1000 }))!
    state.value = 1
    await nextTick()
    localStorage.setItem('t2', JSON.stringify({ __vss: 1, value: '2', expires: Date.now() + 5000 }))
    key.value = 't2'
    expect(state.value).toBe(2)
    vi.advanceTimersByTime(1500)
    // the old key's expiry no longer resets the state
    expect(state.value).toBe(2)
    vi.advanceTimersByTime(4000)
    expect(state.value).toBe(0)
    scope.stop()
  })

  it('an empty key stops persisting until a key is set again', async () => {
    const key = ref('e1')
    const scope = effectScope()
    const [state] = scope.run(() => useState(0, { persist: true, storageKey: key }))!
    key.value = ''
    state.value = 3
    await nextTick()
    expect(localStorage.length).toBe(0)
    key.value = 'e2'
    state.value = 4
    await nextTick()
    expect(localStorage.getItem('e2')).toBe('4')
    scope.stop()
  })

  it('a plain string key keeps working unchanged', async () => {
    // options typed as UseStateOptions (as nuxt-smart-state builds them) still fit
    const options: UseStateOptions<number> = { persist: true, storageKey: 'plain' }
    const [state] = useState(0, options)
    state.value = 1
    await nextTick()
    expect(localStorage.getItem('plain')).toBe('1')
  })
})
