// @smart-state/core/internal: the plumbing the @smart-state adapters are built
// on. Not covered by semver: it changes whenever the adapters need it to.
// One engine with the public entry: both import the same modules.
export {
  bindSmartState,
  smartStore,
  localStore,
  privateStore,
  resetStores,
  releaseStore,
  watchSmartState,
  onAnyChange,
  peekSmartState,
  isHydrated,
  persistOf,
  resolveInitial
} from './store'
export type { BindingOptions, SmartStore } from './store'
export { cookieValue } from './cookie'
export { andThen, decodeStored, encodeEnvelope, isEnvelope, isPromise } from './envelope'
export type { Decoded, Envelope } from './envelope'
export { channelName, forgetPeers, joinChannel, listenToStorage, peersOf } from './tab'
export type { ChannelListener, JoinedChannel, Peer, PeerMessage } from './tab'
