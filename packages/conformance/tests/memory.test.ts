// Ever-changing keys (`todo:${id}`) must not pile up in memory once nothing
// uses them: 50k created and destroyed keys keep the heap bounded.
import { createSmartState } from '@smart-state/core'
import { expect, it } from 'vitest'

const gc = (globalThis as { gc?: () => void }).gc

it.skipIf(!gc)('50k destroyed dynamic keys keep bounded memory', () => {
  gc!()
  const before = process.memoryUsage().heapUsed
  for (let i = 0; i < 50_000; i++) {
    const state = createSmartState({ big: 'x'.repeat(200), i }, { persist: true, storageKey: `memory:${i}` })
    state.destroy()
  }
  localStorage.clear()
  gc!()
  const grownMB = (process.memoryUsage().heapUsed - before) / 1e6
  expect(grownMB).toBeLessThan(3)
}, 60_000)
