'use client'
// the old package name, imported from a client component
import { useSmartState } from 'smart-state'

export function Counter() {
  const [count, setCount] = useSmartState(0, { persist: true, storageKey: 'count' })
  return <button onClick={() => setCount((n) => n + 1)}>{count}</button>
}
