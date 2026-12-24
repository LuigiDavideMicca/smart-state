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

const connect = (dbName: string, storeName: string, version?: number): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, version)
    let gaveUp = false
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(storeName)) req.result.createObjectStore(storeName)
    }
    // another tab holds the old version open and does not let go (a page
    // still on smart-state 1.0): an error now, a new try at the next call
    req.onblocked = () => {
      gaveUp = true
      reject(new Error(`IndexedDB "${dbName}" is open in another tab that must reload first`))
    }
    req.onerror = () => reject(req.error)
    req.onsuccess = () => (gaveUp ? req.result.close() : resolve(req.result))
  })

/** The database, with the object store: one made without it is upgraded. */
const openWith = async (dbName: string, storeName: string): Promise<IDBDatabase> => {
  let version: number | undefined
  for (let tries = 0; ; tries++) {
    try {
      const db = await connect(dbName, storeName, version)
      if (db.objectStoreNames.contains(storeName)) return db
      version = db.version + 1
      db.close()
    } catch (error) {
      // another tab upgraded further in the meantime: see what it left
      if ((error as DOMException | null)?.name !== 'VersionError' || tries > 4) throw error
      version = undefined
    }
  }
}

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

  let opened: Promise<IDBDatabase> | undefined
  const open = (): Promise<IDBDatabase> => {
    if (opened) return opened
    const mine = openWith(dbName, storeName)
    const forget = (): void => {
      if (opened === mine) opened = undefined
    }
    mine.then((db) => {
      // another tab upgrades the database, or the browser dropped the
      // connection: let go, and open again at the next call
      db.onversionchange = () => (forget(), db.close())
      db.onclose = forget
    }, forget)
    return (opened = mine)
  }
  const start = async (mode: IDBTransactionMode): Promise<IDBTransaction> => {
    try {
      return (await open()).transaction(storeName, mode)
    } catch (error) {
      // a connection closed under us (Safari does it to idle tabs)
      if ((error as DOMException | null)?.name !== 'InvalidStateError') throw error
      opened = undefined
      return (await open()).transaction(storeName, mode)
    }
  }
  /** Resolves when the write is on disk, not when it was accepted: a full disk fails here. */
  const write = async (work: (store: IDBObjectStore) => void): Promise<void> => {
    if (typeof indexedDB === 'undefined') return
    const transaction = await start('readwrite')
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = transaction.onerror = () => reject(transaction.error)
      work(transaction.objectStore(storeName))
    })
  }

  const storage: AsyncStorageLike = {
    name: `idb:${dbName}/${storeName}`,
    getItem: async (key) => {
      if (typeof indexedDB === 'undefined') return null
      const value: unknown = await request((await start('readonly')).objectStore(storeName).get(key))
      return typeof value === 'string' ? value : null
    },
    setItem: (key, value) => write((store) => store.put(value, key)),
    removeItem: (key) => write((store) => store.delete(key))
  }
  storages.set(id, storage)
  return storage
}
