// What every engine in one tab shares: the same-tab peers of a key, one
// `storage` listener, and one BroadcastChannel per name.
import type { AsyncStorageLike } from './envelope'

/** The channel of a key: `vss:<key>`, or `vss:session:<key>` for sessionStorage. */
export const channelName = (key: string, session: boolean): string => `vss:${session ? 'session:' : ''}${key}`

/** A removal, a stored value, or undefined set by a peer (not the defaults). */
export interface PeerMessage {
  raw: string | null
  unset?: true
}

/**
 * One user of a key in this tab: a store of the core (React, Solid, Svelte,
 * vanilla) or a Vue `useState` instance. A `storage` event never fires in the
 * tab that wrote, so peers tell each other directly.
 */
export interface Peer {
  receive: (message: PeerMessage) => void
  /** write a pending debounced value now */
  flush: () => void
  /** apply a value another tab wrote, for peers syncing over storage events */
  sync?: (raw: string | null) => void
}

const peers = new WeakMap<AsyncStorageLike, Map<string, Set<Peer>>>()

/** The peers of a key on a storage in this tab (created empty). Client only. */
export const peersOf = (storage: AsyncStorageLike, key: string): Set<Peer> => {
  let byKey = peers.get(storage)
  if (!byKey) peers.set(storage, (byKey = new Map()))
  let set = byKey.get(key)
  if (!set) byKey.set(key, (set = new Set()))
  return set
}

/** Forget a key's peer set once nobody uses it. */
export const forgetPeers = (storage: AsyncStorageLike, key: string, set: Set<Peer>): void => {
  const byKey = peers.get(storage)
  if (set.size === 0 && byKey?.get(key) === set) byKey.delete(key)
}

/**
 * One `storage` listener for the whole tab, finding the peers of the changed
 * key: one listener per peer ran every handler for every event.
 */
let listening = false
export const listenToStorage = (): void => {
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

/**
 * One BroadcastChannel per name in this tab, shared by every peer syncing
 * through it. A channel delivers to every other channel of its name, same tab
 * included: with one channel per peer, a same-tab peer - already updated
 * directly - got the message again a moment later and was reverted to it when
 * it had changed the value in between. One channel per tab never hears its own
 * messages, and opening a key in ten components opens one channel, not ten.
 */
export type ChannelListener = (raw: string | null) => void
interface SharedChannel {
  channel: BroadcastChannel
  listeners: Set<ChannelListener>
}
const channels = new Map<string, SharedChannel>()

export interface JoinedChannel {
  post: (raw: string | null) => void
  leave: () => void
}

export const joinChannel = (name: string, listener: ChannelListener): JoinedChannel => {
  let shared = channels.get(name)
  // a stubbed or replaced BroadcastChannel global gets a channel of its own
  if (!shared || !(shared.channel instanceof BroadcastChannel)) {
    const channel = new BroadcastChannel(name)
    const listeners = new Set<ChannelListener>()
    channel.onmessage = (event: MessageEvent<string | null>) => listeners.forEach((receive) => receive(event.data))
    shared = { channel, listeners }
    channels.set(name, shared)
  }
  const joined = shared
  joined.listeners.add(listener)
  return {
    post: (raw) => joined.channel.postMessage(raw),
    leave: () => {
      joined.listeners.delete(listener)
      if (joined.listeners.size > 0) return
      joined.channel.close()
      if (channels.get(name) === joined) channels.delete(name)
    }
  }
}
