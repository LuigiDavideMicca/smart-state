import type { StorageLike } from './envelope'
import { onClient } from './registry'

/**
 * A storage that lives as long as the page: tests, or the last resort of
 * `fallbackStorage`. Do not make one in a module a server runs: every visitor
 * would share it.
 */
export const memoryStorage = (): StorageLike => {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key)
  }
}

/**
 * The first of these storages that takes a write: `fallbackStorage(() =>
 * localStorage, () => cookieStorage(), memoryStorage)`. Chosen once, at the
 * first use; functions, since reading `localStorage` can itself throw. On the
 * server it stores nothing: a storage there would be every visitor's.
 */
export const fallbackStorage = (...candidates: Array<() => StorageLike | undefined>): StorageLike => {
  let chosen: StorageLike | undefined
  const pick = (): StorageLike | undefined => {
    if (!onClient()) return undefined
    if (chosen) return chosen
    for (const candidate of candidates) {
      try {
        const storage = candidate()
        if (!storage) continue
        const probe = '__smart-state-probe'
        storage.setItem(probe, probe)
        const works = storage.getItem(probe) === probe
        storage.removeItem(probe)
        if (works) return (chosen = storage)
      } catch {
        // blocked or full: the next one
      }
    }
    return (chosen = memoryStorage())
  }
  return {
    getItem: (key) => pick()?.getItem(key) ?? null,
    setItem: (key, value) => pick()?.setItem(key, value),
    removeItem: (key) => pick()?.removeItem(key)
  }
}
