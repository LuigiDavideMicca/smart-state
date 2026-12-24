// The lite engine: a value, a sync storage, tabs over the `storage` event.
// The same store as the full one's to everything around it, less what most
// states never use.
import { envelopeOf, isPromise, json, type AsyncStorageLike, type Serializer } from './envelope'
import { eachWatcher, notifyOf, register, report, resolveNext, revive, storedKey, subscribeTo } from './keyed'
import { onClient, registry } from './registry'
import type { BindingOptions, ErrorContext, Store, StoreOptions } from './types'

/** Options only the full engine knows. */
const FULL_ONLY = [
  'ttl', 'onExpire', 'version', 'migrate', 'schema', 'parse', 'writeDebounce', 'partialize', 'mergeDefaults'
] as const

export function createLiteStore<T>(
  initial: T,
  options: StoreOptions<T>,
  storage?: AsyncStorageLike,
  key?: string,
  id?: string,
  persisted: boolean = storage !== undefined,
  listeners: Set<() => void> = new Set()
): Store<T> {
  const full = storedKey(key ?? '')
  const fresh = (): T => (store.options as BindingOptions<T>).fresh?.() ?? store.initial
  let value: T
  let started = !storage
  let ready = !persisted
  let lastWritten: string | null | undefined
  let blocked = false
  /** a pause held a write back; a removal goes through */
  let due = false
  const hydratedListeners = new Set<() => void>()

  if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    const ignored: string[] = FULL_ONLY.filter((name) => options[name] !== undefined)
    if (options.syncTabs === 'broadcast') ignored.push("syncTabs: 'broadcast'")
    if (ignored.length > 0) {
      console.warn(`[smart-state] "${key}": ${ignored.join(', ')} needs the full entry, the lite one ignores it`)
    }
  }

  const fail = (error: unknown, context: ErrorContext): void => report(store.options, key, error, context)
  const notify = (): void => notifyOf(store)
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
      // newer than what a pause held back here
      due = false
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
  const write = (remove = false): void => {
    if (!storage) return
    due = registry.held && !remove
    if (due) return
    const was = blocked
    try {
      const raw = remove || value === undefined ? null : sync(serializer().write(value))
      if (remove || raw !== lastWritten) void sync(raw === null ? storage.removeItem(full) : storage.setItem(full, raw))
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

  const store: Store<T> = {
    initial,
    key,
    options,
    id,
    listeners,
    lite: (to) => {
      registry.stores.delete(id!)
      registry.dormant.delete(id!)
      if (store.live && !store.asleep) register(to as Store<unknown>)
      // not in storage yet: held by a pause, or the write failed
      const unsaved = due || blocked
      store.moved = to
      if (unsaved) to.set(() => value)
    },
    raw: () => lastWritten,
    get: () => {
      revive(store)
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
      rehydrate: async () => {
        started = true
        if (storage && read('read')) notify()
      }
    },
    subscribe: (listener) => subscribeTo(store, listener),
    sync: () => undefined,
    busy: () => due,
    release: () => {
      if (due) write()
    },
    dispose: () => undefined,
    wake: (forget) => {
      if (forget) {
        started = !storage
        ready = !persisted
        lastWritten = undefined
        due = false
        value = fresh()
      } else if (started && storage && !due && read('sync')) notify()
    },
    heard: (raw) => {
      if (store.options.syncTabs && take(raw, 'sync')) notify()
    }
  }
  value = fresh()
  // the full entry was used on this key since: its store answers from then on
  for (const part of ['controls', undefined] as const) {
    const own = (part ? store[part] : store) as unknown as Record<string, unknown>
    for (const [name, run] of Object.entries(own)) {
      if (typeof run !== 'function' || name === 'lite') continue
      own[name] = (...args: unknown[]): unknown => {
        const to = store.moved
        const now = (to ? ((part ? to[part] : to) as unknown as typeof own)[name] : run) as (...args: unknown[]) => unknown
        return now(...args)
      }
    }
  }
  return store
}
