// The lite engine: a value, a sync storage, tabs over the `storage` event.
// The same store as the full one's to everything around it, less what most
// states never use.
import { envelopeOf, isPromise, json, type AsyncStorageLike, type Serializer } from './envelope'
import { eachWatcher, report, resolveNext, routed, storedKey, subscribeTo } from './keyed'
import { onClient, registry } from './registry'
import type { BindingOptions, ErrorContext, Store, StoreOptions } from './types'

/** Options only the full engine knows. */
const FULL_ONLY = [
  'ttl', 'onExpire', 'version', 'migrate', 'schema', 'parse', 'writeDebounce', 'writeThrottle', 'partialize', 'mergeDefaults'
] as const

export function createLiteStore<T>(
  initial: T,
  options: StoreOptions<T>,
  storage?: AsyncStorageLike,
  key?: string,
  signature?: string,
  id?: string,
  persisted: boolean = storage !== undefined
): Store<T> {
  const full = key === undefined ? '' : storedKey(key)
  const fresh = (): T => (options as BindingOptions<T>).fresh?.() ?? initial
  let value = fresh()
  let started = !storage
  let ready = !persisted
  let lastWritten: string | null | undefined
  let blocked = false
  let paused = false
  let dirty = false
  const hydratedListeners = new Set<() => void>()

  if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    const ignored: string[] = FULL_ONLY.filter((name) => options[name] !== undefined)
    if (options.syncTabs === 'broadcast') ignored.push("syncTabs: 'broadcast'")
    if (ignored.length > 0) {
      console.warn(`[smart-state] "${key}": ${ignored.join(', ')} needs the full entry, the lite one ignores it`)
    }
  }

  const fail = (error: unknown, context: ErrorContext): void => report(store.options, key, error, context)
  const notify = (): void => {
    store.listeners.forEach((listener) => listener())
    eachWatcher(store as Store<unknown>, (listener) => listener())
    if (key !== undefined) registry.changes.forEach((listener) => listener(key, value))
  }
  const sync = <R>(result: R | Promise<R>): R => {
    if (!isPromise(result)) return result as R
    result.catch(() => undefined)
    throw new Error('an async storage or serializer needs the full entry')
  }
  const serializer = (): Serializer<T> => store.options.serializer ?? json

  /** Take a raw value; returns whether the state changed. */
  const take = (raw: string | null, context: ErrorContext): boolean => {
    if (raw !== null && raw === lastWritten) return false
    try {
      // written by the full engine, before or elsewhere: its value, while fresh
      const envelope = raw === null ? undefined : envelopeOf(raw)
      const gone = raw === null || Date.now() > (envelope?.expires ?? Infinity)
      const next = gone ? fresh() : sync(serializer().read(envelope?.value ?? raw))
      lastWritten = raw
      const changed = !Object.is(next, value)
      value = next
      return changed
    } catch (error) {
      fail(error, context)
      return false
    }
  }
  const read = (context: ErrorContext): boolean => {
    try {
      return take(sync(storage!.getItem(full)), context)
    } catch (error) {
      fail(error, context)
      return false
    } finally {
      ready = true
      hydratedListeners.forEach((listener) => listener())
    }
  }
  const write = (remove?: boolean): void => {
    if (!storage) return
    if ((dirty = paused || registry.held)) return
    const was = blocked
    try {
      const raw = remove || value === undefined ? null : sync(serializer().write(value))
      if (raw !== lastWritten) void sync(raw === null ? storage.removeItem(full) : storage.setItem(full, raw))
      lastWritten = raw
      blocked = false
    } catch (error) {
      blocked = true
      fail(error, 'write')
    }
    if (was !== blocked) notify()
  }
  const back = (remove?: boolean): void => {
    store.get()
    value = fresh()
    write(remove)
    notify()
  }

  const store: Store<T> = routed<T>({
    forward: undefined,
    initial,
    key,
    options,
    signature,
    id,
    listeners: new Set(),
    get: () => {
      if (!started) {
        started = true
        read('read')
      }
      return value
    },
    set: (next) => {
      const resolved = resolveNext(next, store.get())
      if (Object.is(resolved, value)) return
      value = resolved
      write()
      notify()
    },
    touch: () => {
      write()
      notify()
    },
    flush: () => Promise.resolve(),
    controls: {
      reset: () => back(),
      clear: () => back(true),
      flush: () => Promise.resolve(),
      hydrated: () => ready,
      onHydrated: (listener) => {
        hydratedListeners.add(listener)
        if (ready && persisted) queueMicrotask(() => hydratedListeners.has(listener) && listener())
        return () => hydratedListeners.delete(listener)
      },
      whenHydrated: () =>
        new Promise((resolve) => {
          store.get()
          if (ready) resolve()
        }),
      persistent: () => storage !== undefined && !blocked && onClient(),
      pause: () => void (paused = true),
      resume: () => {
        paused = false
        store.release()
      },
      rehydrate: async () => {
        started = true
        if (storage && read('read')) notify()
      }
    },
    subscribe: (listener) => subscribeTo(store, listener),
    // a user came: selectors waiting for the key read it now
    sync: () => {
      if (store.listeners.size === 1) eachWatcher(store as Store<unknown>, (listener) => listener())
    },
    busy: () => dirty,
    release: () => {
      if (dirty) write()
    },
    dispose: () => store.listeners.clear(),
    sleep: () => undefined,
    wake: () => {
      if (started && storage && read('sync')) notify()
    },
    onStorage: (raw) => {
      if (store.options.syncTabs && take(raw, 'sync')) notify()
    }
  })
  return store
}
