import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import type { StandardSchemaV1 } from '@smart-state/core'
import { useState } from '../src/useState'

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

/** Delivers synchronously to every other open channel of the same name. */
class FakeChannel {
  static instances: FakeChannel[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  closed = false
  received: unknown[] = []
  constructor(readonly name: string) {
    FakeChannel.instances.push(this)
  }
  postMessage(data: unknown) {
    for (const other of FakeChannel.instances) {
      if (other === this || other.closed || other.name !== this.name) continue
      other.received.push(data)
      other.onmessage?.({ data })
    }
  }
  close() {
    this.closed = true
  }
}

describe('broadcast channels per storage', () => {
  beforeEach(() => {
    FakeChannel.instances = []
    vi.stubGlobal('BroadcastChannel', FakeChannel)
  })

  it('a sessionStorage key has a channel of its own, apart from the localStorage one', () => {
    const scope = effectScope()
    scope.run(() => {
      useState(0, { persist: true, storageKey: 'ch1', syncTabs: 'broadcast' })
      useState(0, { persist: true, storageKey: 'ch1', storageType: 'session', syncTabs: 'broadcast' })
      useState(0, { persist: true, storageKey: 'ch1b', storage: sessionStorage, syncTabs: 'broadcast' })
    })
    expect(FakeChannel.instances.map((c) => c.name)).toEqual(['vss:ch1', 'vss:session:ch1', 'vss:session:ch1b'])
    scope.stop()
  })

  it('a localStorage edit does not reach a sessionStorage instance of the same key', async () => {
    const scope = effectScope()
    const [local, session] = scope.run(() => [
      useState(0, { persist: true, storageKey: 'ch2', syncTabs: 'broadcast' }),
      useState(0, { persist: true, storageKey: 'ch2', storageType: 'session', syncTabs: 'broadcast' })
    ])!
    // what another tab's localStorage instance posts
    new FakeChannel('vss:ch2').postMessage('5')
    expect(local[0].value).toBe(5)
    expect(session[0].value).toBe(0)
    expect(sessionStorage.getItem('ch2')).toBeNull()
    scope.stop()
  })
})
