// @smart-state/core/history: undo and redo over a smart state.
import { getSmartState, isHydrated, setSmartState, storeOf, subscribeSmartState } from './keyed'
import type { StorageRef } from './types'

/** What a history needs of a state: `createSmartState` returns one. */
export interface Undoable<T> {
  get: () => T
  set: (next: T) => void
  subscribe: (listener: (value: T) => void) => () => void
  /** Whether the stored value has been read: its arrival is no step to undo. */
  hydrated?: () => boolean
  onHydrated?: (listener: () => void) => void
}

export interface HistoryOptions {
  /** Steps kept. Default: 100. */
  limit?: number
  /** Changes closer than this many ms are one step: typing. Default: 0, every change. */
  groupWithin?: number
}

export interface History {
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  /** Forget every step; the value stays. */
  clear: () => void
  /** Called when a step is added, undone or forgotten. */
  subscribe: (listener: () => void) => () => void
  /** Stop recording. */
  stop: () => void
}

/**
 * Record the changes of a state from now on. Steps live in memory: the value
 * is persisted, its past is not. A change from another tab is a step too.
 */
export function withHistory<T>(state: Undoable<T>, options: HistoryOptions = {}): History {
  const { limit = 100, groupWithin = 0 } = options
  const past: T[] = []
  const future: T[] = []
  const listeners = new Set<() => void>()
  let current = state.get()
  const isReady = (): boolean => state.hydrated?.() ?? true
  let ready = isReady()
  // the read may bring nothing new: no change tells of it
  if (!ready) state.onHydrated?.(() => (ready = true))
  let moving = false
  let lastAt = -Infinity
  const tell = (): void => listeners.forEach((listener) => listener())
  const stop = state.subscribe((value) => {
    const arrived = !ready
    ready = isReady()
    if (moving || arrived) return void (current = value)
    const now = Date.now()
    if (past.length === 0 || now - lastAt >= groupWithin || groupWithin === 0) {
      past.push(current)
      if (past.length > limit) past.shift()
    }
    lastAt = now
    future.length = 0
    current = value
    tell()
  })
  const move = (from: T[], to: T[]): void => {
    if (from.length === 0) return
    to.push(current)
    const next = from.pop() as T
    moving = true
    try {
      // a function would be taken for an updater
      state.set(next)
      current = next
    } finally {
      moving = false
    }
    lastAt = -Infinity
    tell()
  }
  return {
    undo: () => move(past, future),
    redo: () => move(future, past),
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    clear: () => {
      past.length = future.length = 0
      tell()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    stop
  }
}

/** A keyed state, whichever framework holds it, for `withHistory(keyedState('doc'))`. */
export const keyedState = <T>(storageKey: string, from?: StorageRef): Undoable<T> => ({
  get: () => getSmartState<T>(storageKey, from) as T,
  set: (next) => setSmartState<T>(storageKey, () => next, from),
  subscribe: (listener) => subscribeSmartState<T>(storageKey, listener, from),
  hydrated: () => isHydrated(storageKey, from),
  onHydrated: (listener) => void storeOf(storageKey, from)?.controls.onHydrated(listener)
})
