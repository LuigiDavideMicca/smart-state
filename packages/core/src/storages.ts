import type { StorageLike } from './envelope'

/** A storage that lives as long as the page: tests, or the last resort of `fallbackStorage`. */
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
 * first use; functions, since reading `localStorage` can itself throw.
 */
export const fallbackStorage = (...candidates: Array<() => StorageLike | undefined>): StorageLike => {
  let chosen: StorageLike | undefined
  const pick = (): StorageLike => {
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
    getItem: (key) => pick().getItem(key),
    setItem: (key, value) => pick().setItem(key, value),
    removeItem: (key) => pick().removeItem(key)
  }
}
