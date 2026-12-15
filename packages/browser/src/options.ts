// What a test page is asked to mount, from its query string, and the storage it names.
import type { AsyncStorageLike, SmartStateOptions } from '@smart-state/core'
import { cookieStorage } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'

export interface Harness {
  get: () => unknown
  set: (value: unknown) => void
  flush: () => Promise<void>
  hydrated: () => boolean
  errors: Array<[string, string]>
}

declare global {
  interface Window {
    harness: Harness
  }
}

export function optionsFromQuery(errors: Harness['errors']): { initial: unknown; options: SmartStateOptions<unknown> } {
  const q = new URLSearchParams(location.search)
  const num = (name: string): number | undefined => (q.has(name) ? Number(q.get(name)) : undefined)
  const storageName = q.get('storage')
  const storage: AsyncStorageLike | undefined =
    storageName === 'idb' ? indexedDBStorage() : storageName === 'cookie' ? cookieStorage() : undefined
  const sync = q.get('syncTabs')
  return {
    initial: JSON.parse(q.get('initial') ?? '"initial"'),
    options: {
      persist: true,
      storageKey: q.get('key') ?? 'k',
      storageType: q.get('storageType') === 'session' ? 'session' : 'local',
      storage,
      syncTabs: sync === null ? undefined : sync === 'true' ? true : (sync as 'storage' | 'broadcast'),
      ttl: num('ttl'),
      writeDebounce: num('writeDebounce'),
      onError: (error, context) => void errors.push([String(error), context])
    }
  }
}
