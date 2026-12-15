// @smart-state/core/idb: an async storage on IndexedDB, for values too big
// or too many for localStorage. Plain IDB calls, no wrapper library.
import type { AsyncStorageLike } from './envelope'

export interface IndexedDBStorageOptions {
  /** Database name. Default: `smart-state`. */
  dbName?: string
  /** Object store name. Default: `kv`. */
  storeName?: string
}

// One storage per database and store: same-tab users of a key find each
// other through their storage object.
const storages = new Map<string, AsyncStorageLike>()

const request = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

/**
 * An `AsyncStorageLike` over IndexedDB. Values arrive after the first read
 * (see `hydrated()`); `syncTabs: true` syncs tabs over a BroadcastChannel.
 * Without IndexedDB (the server) reads return null and writes do nothing.
 */
export function indexedDBStorage(options: IndexedDBStorageOptions = {}): AsyncStorageLike {
  const { dbName = 'smart-state', storeName = 'kv' } = options
  const id = JSON.stringify([dbName, storeName])
  const existing = storages.get(id)
  if (existing) return existing

  let db: Promise<IDBDatabase> | undefined
  const open = (): Promise<IDBDatabase> => {
    if (!db) {
      const req = indexedDB.open(dbName)
      req.onupgradeneeded = () => req.result.createObjectStore(storeName)
      db = request(req)
    }
    return db
  }
  const run = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => {
    if (typeof indexedDB === 'undefined') return undefined
    const store = (await open()).transaction(storeName, mode).objectStore(storeName)
    return request(work(store))
  }

  const storage: AsyncStorageLike = {
    getItem: async (key) => {
      const value = await run('readonly', (store) => store.get(key) as IDBRequest<unknown>)
      return typeof value === 'string' ? value : null
    },
    setItem: async (key, value) => void (await run('readwrite', (store) => store.put(value, key))),
    removeItem: async (key) => void (await run('readwrite', (store) => store.delete(key)))
  }
  storages.set(id, storage)
  return storage
}
