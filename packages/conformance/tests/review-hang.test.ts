import { expect, it } from 'vitest'
import { createSmartState } from '@smart-state/core'
it('K: flush ends when a value expired under a rehydrate with an early updater', async () => {
  let ms = 1
  const map = new Map<string, string>()
  const storage = { getItem: (k: string) => new Promise<string | null>((r) => setTimeout(() => r(map.get(k) ?? null), ms)), setItem: async (k: string, v: string) => void map.set(k, v), removeItem: async (k: string) => void map.delete(k) }
  const s = createSmartState(0, { persist: true, storageKey: 'k', storage, ttl: 60 })
  await s.whenHydrated(); s.set(1); await s.flush()
  ms = 100
  void s.rehydrate()
  s.set((n) => n + 1)
  await new Promise((r) => setTimeout(r, 200))
  process.stderr.write('K before flush, value ' + s.get() + '\n')
  let turns = 0, ended = false
  void s.flush().then(() => (ended = true))
  while (!ended && turns < 200000) { turns++; await Promise.resolve() }
  process.stderr.write('K ended ' + ended + ' after ' + turns + '\n')
  if (!ended) process.exit(3)
})
