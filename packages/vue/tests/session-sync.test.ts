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

describe('sessionStorage with broadcast sync', () => {
  beforeEach(() => {
    FakeChannel.instances = []
    vi.stubGlobal('BroadcastChannel', FakeChannel)
  })

  it("on sessionStorage, a value from another tab is stored in this tab's sessionStorage too", async () => {
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState(0, { persist: true, storageKey: 'ss1', storageType: 'session', syncTabs: 'broadcast' })
    )!
    const otherTab = new FakeChannel('vss:session:ss1')
    otherTab.postMessage('3')
    expect(state.value).toBe(3)
    expect(sessionStorage.getItem('ss1')).toBe('3')
    await tick()
    // not sent back
    expect(otherTab.received).toEqual([])
    // a removal is stored too
    otherTab.postMessage(null)
    expect(state.value).toBe(0)
    expect(sessionStorage.getItem('ss1')).toBeNull()
    await tick()
    expect(otherTab.received).toEqual([])
    scope.stop()
  })

  it('on sessionStorage, an invalid value from another tab is not stored', () => {
    sessionStorage.setItem('ss2', '1')
    const scope = effectScope()
    const [state] = scope.run(() =>
      useState(0, {
        persist: true,
        storageKey: 'ss2',
        storageType: 'session',
        syncTabs: 'broadcast',
        parse: (v) => {
          if (typeof v !== 'number') throw new Error('nan')
          return v
        },
        onError: () => {}
      })
    )!
    new FakeChannel('vss:session:ss2').postMessage('"x"')
    expect(state.value).toBe(1)
    expect(sessionStorage.getItem('ss2')).toBe('1')
    scope.stop()
  })
})
