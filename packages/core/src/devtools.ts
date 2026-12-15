// @smart-state/core/devtools: keyed states in the Redux DevTools extension.
import { onAnyChange, setSmartState } from './store'

export interface DevtoolsOptions {
  /** The instance name shown in the extension. Default: `smart-state`. */
  name?: string
  /** Only these keys. Default: every keyed state. */
  keys?: string[]
}

interface Connection {
  init: (state: unknown) => void
  send: (action: { type: string }, state: unknown) => void
  subscribe: (listener: (message: { type: string; payload?: { type: string }; state?: string }) => void) => unknown
  unsubscribe?: () => void
}

/**
 * Show every keyed state in the Redux DevTools extension: each change is an
 * action `set <key>`, the state is every key seen so far, and jumping to a
 * past state sets those values back. Does nothing without the extension and
 * in production builds. Returns the disconnect function.
 */
export function connectDevtools(options: DevtoolsOptions = {}): () => void {
  const extension =
    typeof window === 'undefined'
      ? undefined
      : (window as unknown as { __REDUX_DEVTOOLS_EXTENSION__?: { connect: (o: { name: string }) => Connection } })
          .__REDUX_DEVTOOLS_EXTENSION__
  if (!extension || (typeof process !== 'undefined' && process.env.NODE_ENV === 'production')) return () => {}
  const connection = extension.connect({ name: options.name ?? 'smart-state' })
  const state: Record<string, unknown> = {}
  const shown = (key: string): boolean => !options.keys || options.keys.includes(key)
  let travelling = false
  connection.init(state)
  const stop = onAnyChange((key, value) => {
    if (!shown(key)) return
    state[key] = value
    if (!travelling) connection.send({ type: `set ${key}` }, state)
  })
  connection.subscribe((message) => {
    const jump = message.payload?.type
    if (message.type !== 'DISPATCH' || (jump !== 'JUMP_TO_STATE' && jump !== 'JUMP_TO_ACTION') || !message.state) return
    travelling = true
    try {
      for (const [key, value] of Object.entries(JSON.parse(message.state) as Record<string, unknown>)) {
        if (shown(key)) setSmartState(key, value)
      }
    } finally {
      travelling = false
    }
  })
  return () => {
    stop()
    connection.unsubscribe?.()
  }
}
