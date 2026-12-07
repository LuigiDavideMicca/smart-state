import {
  ref,
  shallowRef,
  watch,
  toRaw,
  getCurrentScope,
  getCurrentInstance,
  onScopeDispose,
  onMounted,
  onBeforeMount,
  isRef,
  type ComputedRef,
  type Ref,
  type UnwrapRef
} from 'vue'
import { decodeStored, type DecodeOptions, type Envelope } from './decode'

type StorageType = 'local' | 'session'

/** Anything with the synchronous subset of the Web Storage API. */
export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export interface Serializer<T> {
  read: (raw: string) => T
  write: (value: T) => string
}

/** Minimal vendored Standard Schema v1 interface (https://standardschema.dev) — no dependency. */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown
    ) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>
  }
}

export type StandardSchemaResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<{ readonly message: string }> }

export interface UseStateOptions<T> {
  /** Use a shallowRef instead of a deep ref. */
  shallow?: boolean
  /** Persist the value to web storage (requires `storageKey`). */
  persist?: boolean
  storageKey?: string
  /** `local` (default) or `session`. On `session`, cross-tab sync needs `syncTabs: 'broadcast'`. */
  storageType?: StorageType
  /** Custom storage (cookies, memory, …); takes precedence over `storageType`. */
  storage?: StorageLike
  /** Watch nested mutations and persist them too. */
  deepWatch?: boolean
  /**
   * Keep the value in sync across browser tabs: `true` or `'storage'` via the
   * `storage` event, `'broadcast'` via a `BroadcastChannel` named
   * `vss:<storageKey>` (`vss:session:<storageKey>` on sessionStorage; falls
   * back to storage events where unavailable).
   * Instances sharing a key in the same tab always stay in sync.
   */
  syncTabs?: boolean | 'storage' | 'broadcast'
  /** Milliseconds a persisted value stays fresh; expired values fall back to the initial value. */
  ttl?: number
  /**
   * Debounce persisted writes by this many ms (great for text inputs). Same-tab
   * instances and `'broadcast'` sync stay instant; `storage`-event sync follows
   * the write. A pending write is flushed when the page is hidden or closed.
   */
  writeDebounce?: number
  /** Custom (de)serialization; defaults to JSON. */
  serializer?: Serializer<T>
  /** Validate untrusted data from storage or other tabs: return the value or throw. */
  parse?: (value: unknown) => T
  /** Standard Schema (Zod 4, Valibot, ArkType…) validating hydrated data. Wins over `parse`. */
  schema?: StandardSchemaV1<unknown, T>
  /** Schema version of the persisted value. Bump it when the shape changes. */
  version?: number
  /** Upgrade values persisted with an older version; return undefined to discard them. */
  migrate?: (value: unknown, fromVersion: number) => T | undefined
  /**
   * Merge stored plain objects over the initial one after parse/schema/migrate:
   * `true` for a shallow `{ ...defaults, ...stored }`, or a custom merge function.
   */
  mergeDefaults?: boolean | ((stored: T, defaults: T) => T)
  /**
   * When the stored value is read: `'immediate'` (default) during setup, or
   * `'mounted'` after the component mounts, so a server-rendered page hydrates
   * with the initial value and switches to the stored one without a mismatch.
   */
  hydrate?: 'immediate' | 'mounted'
  /** Called instead of `console.warn` when reading, writing or syncing fails. */
  onError?: (error: unknown, context: 'read' | 'write' | 'sync') => void
}

/** A storage key: a string, or a ref, computed or getter to follow a changing key. */
export type StorageKeySource = string | Ref<string> | ComputedRef<string> | (() => string)

/**
 * The options `useState` takes: `UseStateOptions` with a `storageKey` that can
 * also be reactive. When it changes, a pending write is flushed to the old
 * key, and the state is read from the new one (or starts from the initial
 * value) and synced under it.
 */
export interface UseStateReactiveOptions<T> extends Omit<UseStateOptions<T>, 'storageKey'> {
  storageKey?: StorageKeySource
}

export type SetState<T> = (next: T | ((current: T) => T)) => void

export interface UseStateControls {
  /** Back to the initial value (persisted too, when persistence is on). */
  reset: () => void
  /** Remove the persisted entry and go back to the initial value. */
  clear: () => void
  /** Write a pending debounced value now. */
  flush: () => void
}

export type UseStateReturn<T> = [Ref<UnwrapRef<T>>, SetState<T>, UseStateControls]

const isClient = typeof window !== 'undefined'

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]'

const defaultSerializer = <T>(): Serializer<T> => ({
  read: (raw) => JSON.parse(raw) as T,
  write: (value) => JSON.stringify(value)
})

/**
 * A fresh copy of the defaults, so state never aliases the caller's object:
 * deep edits used to write into the defaults themselves, breaking `reset()`
 * and leaking between stores built from one constant. Only plain objects and
 * arrays are copied; class instances, functions and markRaw objects are kept
 * as they are, prototype and all (structuredClone turned a class instance
 * into a plain object and dropped markRaw).
 */
const cloneDefaults = <T>(value: T): T => {
  const raw = toRaw(value) as unknown
  if (Array.isArray(raw)) return raw.map(cloneDefaults) as T
  const proto = raw !== null && typeof raw === 'object' ? Object.getPrototypeOf(raw) : undefined
  if (
    (proto === Object.prototype || proto === null) &&
    !(raw as { __v_skip?: boolean }).__v_skip
  ) {
    const source = raw as Record<string, unknown>
    const copy: Record<string, unknown> = {}
    for (const key of Object.keys(source)) copy[key] = cloneDefaults(source[key])
    return copy as T
  }
  return raw as T
}

/**
 * Instances persisting under the same storage and key in this tab. A `storage`
 * event never fires in the tab that wrote, so without this two components
 * using one key drifted apart. Client only: on the server it would outlive the
 * request.
 */
/** removal, a stored value, or undefined set by a peer (not the defaults) */
type PeerMessage = { raw: string | null; unset?: true }
interface Peer {
  receive: (message: PeerMessage) => void
  /** write a pending debounced value now */
  flush: () => void
  /** apply a value another tab wrote, for instances syncing over storage events */
  sync?: (raw: string | null) => void
}
const peers = new WeakMap<StorageLike, Map<string, Set<Peer>>>()

/**
 * One `storage` listener for the whole tab, finding the instances of the
 * changed key in the registry: one listener per instance ran every instance's
 * handler for every event, so each event cost as much as there were keys.
 */
let listening = false
const listenToStorage = () => {
  if (listening) return
  listening = true
  window.addEventListener('storage', (event) => {
    const byKey = event.storageArea && peers.get(event.storageArea)
    if (!byKey) return
    // key null: the other tab called storage.clear()
    if (event.key === null) byKey.forEach((set) => set.forEach((peer) => peer.sync?.(null)))
    else byKey.get(event.key)?.forEach((peer) => peer.sync?.(event.newValue))
  })
}

const peersOf = (storage: StorageLike, key: string): Set<Peer> => {
  let byKey = peers.get(storage)
  if (!byKey) peers.set(storage, (byKey = new Map()))
  let set = byKey.get(key)
  if (!set) byKey.set(key, (set = new Set()))
  return set
}

/**
 * One BroadcastChannel per name in this tab, shared by every instance syncing
 * through it. A channel delivers to every other channel of its name, same tab
 * included: with one channel per instance, a same-tab peer - already updated
 * directly - got the message again a moment later and was reverted to it when
 * it had changed the value in between. One channel per tab never hears its own
 * messages, and opening a key in ten components opens one channel, not ten.
 */
type ChannelListener = (raw: string | null) => void
interface SharedChannel {
  channel: BroadcastChannel
  listeners: Set<ChannelListener>
}
const channels = new Map<string, SharedChannel>()

const joinChannel = (name: string, listener: ChannelListener) => {
  let shared = channels.get(name)
  // a stubbed or replaced BroadcastChannel global gets a channel of its own
  if (!shared || !(shared.channel instanceof BroadcastChannel)) {
    const channel = new BroadcastChannel(name)
    const listeners = new Set<ChannelListener>()
    channel.onmessage = (event: MessageEvent<string | null>) =>
      listeners.forEach((receive) => receive(event.data))
    shared = { channel, listeners }
    channels.set(name, shared)
  }
  const joined = shared
  joined.listeners.add(listener)
  return {
    post: (raw: string | null) => joined.channel.postMessage(raw),
    leave: () => {
      joined.listeners.delete(listener)
      if (joined.listeners.size > 0) return
      joined.channel.close()
      if (channels.get(name) === joined) channels.delete(name)
    }
  }
}

export function useState<T>(
  initialValue: T,
  options: UseStateReactiveOptions<T> = {}
): UseStateReturn<T> {
  const {
    shallow = false,
    persist = false,
    storageKey: keySource = '',
    storageType = 'local',
    storage: customStorage,
    deepWatch = false,
    syncTabs = false,
    ttl,
    writeDebounce,
    serializer = defaultSerializer<T>(),
    parse,
    schema,
    version,
    migrate,
    mergeDefaults = false,
    hydrate = 'immediate',
    onError = (error, context) =>
      console.warn(`[vue-smart-state] ${context} failed for key "${storageKey}"`, error)
  } = options

  const reactiveKey = typeof keySource !== 'string'
  const resolveKey = (): string =>
    typeof keySource === 'function' ? keySource() : isRef(keySource) ? keySource.value : keySource
  let storageKey = resolveKey()

  const defaults = cloneDefaults(initialValue)
  const freshDefaults = (): T => cloneDefaults(defaults)

  const persisting =
    persist && (storageKey !== '' || reactiveKey) && (customStorage !== undefined || isClient)
  if (persist && storageKey === '' && !reactiveKey && isClient) {
    console.warn(
      '[vue-smart-state] `persist` is on but `storageKey` is empty — nothing will be stored'
    )
  }

  // reading window.localStorage throws where storage is blocked (Safari with
  // cookies off, sandboxed iframes): the state then lives in memory
  let storage: StorageLike | undefined
  if (persisting) {
    try {
      storage =
        customStorage ?? (storageType === 'local' ? window.localStorage : window.sessionStorage)
    } catch (error) {
      onError(error, 'read')
    }
  }

  const withDefaults = (stored: T): T => {
    if (!mergeDefaults || !isPlainObject(stored) || !isPlainObject(defaults)) return stored
    if (mergeDefaults === true) return { ...freshDefaults(), ...stored } as T
    return mergeDefaults(stored, freshDefaults())
  }

  // the expiry of the last decoded envelope, and whether it had passed
  let decodedExpires: number | undefined
  let decodedExpired = false
  let decodedMigrated = false
  const decodeOptions: DecodeOptions<T> = {
    serializer: options.serializer,
    parse,
    schema,
    version,
    migrate,
    onError
  }
  const decode = (raw: string, context: 'read' | 'sync'): T | undefined => {
    const decoded = decodeStored(raw, decodeOptions, storageKey)
    decodedExpires = decoded.expires
    decodedExpired = decoded.expired === true
    decodedMigrated = decoded.migrated === true
    // rejected like a throwing parse would be, falling back all the same
    if (decoded.rejected) onError(decoded.rejected, context)
    return decoded.value === undefined ? undefined : withDefaults(decoded.value)
  }

  const payloadOf = (val: unknown): string | undefined =>
    val === undefined ? undefined : serializer.write(toRaw(val) as T)

  /** The stored string for a serializer payload: itself, or an envelope with a ttl/version. */
  let encodedExpires: number | undefined
  const encode = (written: string, expires?: number): string => {
    encodedExpires = undefined
    if (ttl === undefined && version === undefined) return written
    const envelope: Envelope = { __vss: 1, value: written }
    if (ttl !== undefined) envelope.expires = encodedExpires = expires ?? Date.now() + ttl
    if (version !== undefined) envelope.v = version
    return JSON.stringify(envelope)
  }

  // a peer's debounced edit not yet written is newer than storage: reading
  // around it showed the old value, and an edit made from that lost the peer's
  let samePeers = isClient && storage && storageKey ? peersOf(storage, storageKey) : undefined
  // A value past its ttl goes back to the initial value in memory too, on
  // time, like a reload would show it: an expired token stayed on screen and
  // in use for as long as the tab was open.
  let expiresAt: number | undefined
  let expiryTimer: ReturnType<typeof setTimeout> | undefined
  const track = (expires: number | undefined) => {
    expiresAt = expires
    if (expiryTimer !== undefined) clearTimeout(expiryTimer)
    expiryTimer = undefined
    if (expires === undefined || !isClient) return
    // setTimeout fires at once past ~24.8 days: wait in steps
    expiryTimer = setTimeout(
      () => {
        expiryTimer = undefined
        onExpiry()
      },
      Math.min(Math.max(expires - Date.now(), 0) + 1, 2 ** 31 - 1)
    )
  }

  const readStored = (): T | undefined => {
    if (!storage || !storageKey) return undefined
    samePeers?.forEach((peer) => peer.flush())
    try {
      const stored = storage.getItem(storageKey)
      const decoded = stored === null ? undefined : decode(stored, 'read')
      track(decoded === undefined ? undefined : decodedExpires)
      // an expired entry is deleted, not left behind for anyone to read
      if (stored !== null && decodedExpired) storage.removeItem(storageKey)
      // migrated once, stored with the current version: it was migrated
      // again on every load. Its expiry is kept, not renewed.
      if (decoded !== undefined && decodedMigrated && isClient) {
        try {
          storage.setItem(storageKey, encode(payloadOf(decoded) as string, decodedExpires))
        } catch (error) {
          onError(error, 'write')
        }
      }
      return decoded
    } catch (error) {
      onError(error, 'read')
      return undefined
    }
  }

  const deferRead = hydrate === 'mounted' && getCurrentInstance() !== null
  const readValue = deferRead ? undefined : readStored()
  // a stored value replaces the defaults: copying them first was wasted work
  const value = readValue === undefined ? freshDefaults() : readValue

  const state = (shallow ? shallowRef(value) : ref(value)) as Ref<UnwrapRef<T>>

  // What storage holds for this key as far as this instance knows, as the
  // serializer's payload - not the stored envelope, whose ttl expiry differs on
  // every encode. Without a ttl a state matching it has nothing to write.
  let known: { payload: string | undefined; removed?: boolean } | undefined
  const tryPayload = (val: unknown): { payload: string | undefined } | undefined => {
    try {
      return { payload: payloadOf(val) }
    } catch (error) {
      onError(error, 'write')
      return undefined
    }
  }
  // with deepWatch, the payload of the state as last handled or assigned, to
  // catch an in-place edit the stopped watcher never got to
  let lastPayload: { payload: string | undefined } | undefined
  if (readValue !== undefined) lastPayload = known = tryPayload(readValue)

  let channel: ReturnType<typeof joinChannel> | undefined
  // set when syncing over a channel / persisting: follow a changed key
  let joinKey: (() => void) | undefined
  let switchKey: ((next: string) => void) | undefined

  // A value that came from outside - another tab, a same-tab peer, clear(),
  // a removal - is already what storage holds and must not be written back:
  // that re-created removed keys, undid clear(), and with a ttl bounced
  // between tabs forever. The watcher skips exactly that payload, once; a real
  // edit made in the same tick, deep or not, differs and is written.
  // Without deepWatch only a new value fires the watcher, so the quiet value is
  // recognised by identity, with no serializing; a deep watcher also fires for
  // nested edits of that same object, so it compares payloads.
  let quietPayload: { payload: string | undefined } | undefined
  let quietValue: { value: unknown } | undefined
  let quiet = false
  const assignQuietly = (next: unknown, payload?: { payload: string | undefined }) => {
    if (deepWatch) lastPayload = quietPayload = payload ?? tryPayload(next)
    else quietValue = { value: next }
    quiet = true
    state.value = next as UnwrapRef<T>
    quiet = false
  }

  const notify = (message: PeerMessage) => {
    channel?.post(message.raw)
    samePeers?.forEach((peer) => peer !== self && peer.receive(message))
  }

  const write = (val: unknown, serialized?: string) => {
    if (!storage || !storageKey) return
    try {
      if (val === undefined) {
        // JSON has no undefined: storing it wrote the string "undefined",
        // which failed to parse on the next load
        if (known?.removed && known.payload === undefined) return
        storage.removeItem(storageKey)
        track(undefined)
        known = { payload: undefined, removed: true }
        notify({ raw: null, unset: true })
        return
      }
      const payload = serialized ?? (payloadOf(val) as string)
      // with a ttl an equal value is written anyway: it renews the expiry
      if (ttl === undefined && known && known.payload === payload) return
      const raw = encode(payload)
      storage.setItem(storageKey, raw)
      track(encodedExpires)
      known = { payload }
      notify({ raw })
    } catch (error) {
      onError(error, 'write')
    }
  }

  let writeTimer: ReturnType<typeof setTimeout> | undefined
  const cancelPendingWrite = () => {
    if (writeTimer !== undefined) {
      clearTimeout(writeTimer)
      writeTimer = undefined
    }
  }
  const flush = () => {
    if (writeTimer === undefined) return
    cancelPendingWrite()
    write(state.value)
  }

  /** Applies a value from outside; true when it was accepted as it is. */
  const applyExternal = (raw: string | null): boolean => {
    cancelPendingWrite()
    if (raw === null) {
      track(undefined)
      const fresh = freshDefaults()
      const payload = tryPayload(fresh)
      known = { payload: payload?.payload, removed: true }
      assignQuietly(fresh, payload)
      return true
    }
    try {
      const decoded = decode(raw, 'sync')
      track(decoded === undefined ? undefined : decodedExpires)
      const next = decoded === undefined ? freshDefaults() : decoded
      known = tryPayload(next)
      assignQuietly(next, known)
      return decoded !== undefined
    } catch (error) {
      onError(error, 'sync')
      return false
    }
  }

  function onPeer(message: PeerMessage) {
    cancelPendingWrite()
    if (message.unset) {
      // a peer set undefined: same value here, not the defaults
      known = { payload: undefined, removed: true }
      assignQuietly(undefined)
      return
    }
    applyExternal(message.raw)
  }
  const self: Peer = { receive: onPeer, flush: () => flush() }

  function onExpiry() {
    if (expiresAt === undefined) return
    if (Date.now() <= expiresAt) return track(expiresAt)
    // storage may hold a renewal this instance has not heard of yet
    const stored = readStored()
    const next = stored === undefined ? freshDefaults() : stored
    const payload = tryPayload(next)
    known = stored === undefined ? { payload: payload?.payload, removed: true } : payload
    assignQuietly(next, payload)
  }

  // with hydrate: 'mounted', nothing is persisted before the stored value has
  // been read - a write from setup would have replaced it - except a write
  // made after setup, such as a child's onMounted, which is newer than storage
  let mountedRead = !deferRead
  let touchedAfterSetup = false

  if (storage) {
    // the value the watcher last handled, to catch a change it never got to
    let handled = toRaw(state.value) as unknown
    const persistChange = (val: unknown) => {
      handled = toRaw(val)
      if (quietValue) {
        const wasQuiet = toRaw(val) === quietValue.value
        quietValue = undefined
        if (wasQuiet) return
      }
      const current = tryPayload(val)
      if (!current) return
      if (deepWatch) lastPayload = current
      if (quietPayload && quietPayload.payload === current.payload) {
        quietPayload = undefined
        return
      }
      quietPayload = undefined
      if (!mountedRead && !touchedAfterSetup) return
      if (ttl === undefined && known && known.payload === current.payload) {
        // an edit reverted before its debounced write: storage is right,
        // the peers that were told about the edit are not
        if (writeTimer !== undefined) {
          cancelPendingWrite()
          try {
            notify(val === undefined ? { raw: null, unset: true } : { raw: encode(current.payload as string) })
          } catch (error) {
            onError(error, 'sync')
          }
        }
        return
      }
      if (writeDebounce === undefined) {
        write(val, current.payload)
        return
      }
      cancelPendingWrite()
      writeTimer = setTimeout(() => {
        writeTimer = undefined
        write(state.value)
      }, writeDebounce)
      // broadcast and same-tab peers do not wait for the debounced write
      try {
        notify(val === undefined ? { raw: null, unset: true } : { raw: encode(current.payload as string) })
      } catch (error) {
        onError(error, 'sync')
      }
    }
    watch(state, persistChange, { deep: deepWatch })

    samePeers?.add(self)

    if (writeDebounce !== undefined && isClient) {
      // a pending write died with the tab: only scope disposal flushed it
      const onHide = () => {
        if (document.visibilityState === 'hidden') flush()
      }
      window.addEventListener('pagehide', flush)
      document.addEventListener('visibilitychange', onHide)
      if (getCurrentScope()) {
        onScopeDispose(() => {
          window.removeEventListener('pagehide', flush)
          document.removeEventListener('visibilitychange', onHide)
        })
      }
    }

    // Persists what the watcher has not handled yet and lets go of the key.
    // The watcher is stopped before a disposal: a value set in the same tick
    // (an onBeforeUnmount, a scope stopped right after a set) was never
    // persisted, nor was an in-place deep edit.
    const leaveKey = () => {
      if (toRaw(state.value) !== handled) persistChange(state.value)
      else if (deepWatch) {
        const before = lastPayload ?? tryPayload(defaults)
        if (before && tryPayload(state.value)?.payload !== before.payload) persistChange(state.value)
      }
      flush()
      track(undefined)
      samePeers?.delete(self)
      // forget keys nobody uses any more
      if (samePeers?.size === 0) peers.get(storage!)?.delete(storageKey)
      samePeers = undefined
      channel?.leave()
      channel = undefined
    }
    if (getCurrentScope()) onScopeDispose(leaveKey)

    switchKey = (next: string) => {
      leaveKey()
      storageKey = next
      known = undefined
      if (isClient && next) {
        samePeers = peersOf(storage!, next)
        samePeers.add(self)
      }
      joinKey?.()
      // with hydrate: 'mounted', the read waits for the mount
      if (!mountedRead) return
      const stored = readStored()
      known = stored === undefined ? undefined : tryPayload(stored)
      assignQuietly(stored === undefined ? freshDefaults() : stored, known)
      handled = toRaw(state.value)
    }

    if (deferRead) {
      let setupDone = false
      // synchronous only until mount, then stopped: a deep sync watcher left
      // running walked the whole state on every single mutation
      const stopTracking = watch(
        state,
        () => {
          if (!quiet && setupDone) touchedAfterSetup = true
        },
        { flush: 'sync', deep: deepWatch }
      )
      onBeforeMount(() => {
        setupDone = true
      })
      onMounted(() => {
        stopTracking()
        mountedRead = true
        if (touchedAfterSetup) return
        const stored = readStored()
        if (stored === undefined) return
        const setupWrote = tryPayload(state.value)?.payload !== tryPayload(defaults)?.payload
        if (setupWrote) {
          console.warn(
            `[vue-smart-state] "${storageKey}" was set during setup with hydrate: 'mounted' — the stored value replaces it at mount; set it in onMounted instead`
          )
        }
        known = tryPayload(stored)
        assignQuietly(stored, known)
      })
    }
  }

  // Cross-tab sync is a browser feature: on the server a BroadcastChannel
  // opened per request was never closed, leaking and keeping Node alive
  if (isClient && storage && syncTabs !== false && syncTabs !== undefined) {
    // Inside a component/effect scope the listener/channel dies with it; at
    // module level (global stores) it intentionally lives for the session.
    if (syncTabs === 'broadcast' && typeof BroadcastChannel !== 'undefined') {
      // sessionStorage has a channel of its own: sharing `vss:<key>` with
      // localStorage let one storage's edits overwrite the other's state
      const prefix = customStorage === undefined && storageType === 'session' ? 'vss:session:' : 'vss:'
      // each tab has its own sessionStorage: a value from another tab is
      // stored here too, or a reload showed the old one. Not sent on again.
      const onMessage =
        prefix === 'vss:session:'
          ? (raw: string | null) => {
              if (!applyExternal(raw)) return
              try {
                if (raw === null) storage!.removeItem(storageKey)
                else storage!.setItem(storageKey, raw)
              } catch (error) {
                onError(error, 'write')
              }
            }
          : applyExternal
      joinKey = () => {
        if (storageKey) channel = joinChannel(prefix + storageKey, onMessage)
      }
      joinKey()
    } else {
      // found through the same-tab registry, which follows a changed key
      self.sync = applyExternal
      listenToStorage()
    }
  }

  if (reactiveKey && switchKey) {
    const follow = switchKey
    // sync: a change made before the key switch belongs to the old key
    watch(resolveKey, (next) => next !== storageKey && follow(next), { flush: 'sync' })
  }

  const setState: SetState<T> = (next) => {
    const current = toRaw(state.value) as T
    let resolved = typeof next === 'function' ? (next as (current: T) => T)(current) : next
    // an updater that mutated and returned the raw object changed it behind
    // the proxy: same identity, so nothing re-rendered and nothing persisted
    if (typeof next === 'function' && resolved === current) {
      if (Array.isArray(resolved)) resolved = [...resolved] as T
      else if (isPlainObject(resolved)) resolved = { ...resolved } as T
    }
    state.value = resolved as UnwrapRef<T>
  }

  const controls: UseStateControls = {
    reset: () => {
      cancelPendingWrite()
      const fresh = freshDefaults()
      // reset persists the defaults, even over a removed entry
      known = undefined
      write(fresh)
      assignQuietly(fresh)
    },
    clear: () => {
      cancelPendingWrite()
      const fresh = freshDefaults()
      try {
        if (storage && storageKey) {
          storage.removeItem(storageKey)
          track(undefined)
          known = { payload: payloadOf(fresh), removed: true }
          notify({ raw: null })
        }
      } catch (error) {
        onError(error, 'write')
      }
      assignQuietly(fresh)
    },
    flush
  }

  return [state, setState, controls]
}
