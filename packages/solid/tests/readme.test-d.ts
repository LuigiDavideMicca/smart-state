// The README's examples, type-checked (JSX left out: the logic as written).
import { createSmartState, type StandardSchemaV1 } from '../src/index'

interface User { name: string }
declare const guest: User
declare const User: StandardSchemaV1<unknown, User>
declare const upgrade: (old: unknown) => User

export function quickStart(): void {
  const [count, setCount, { reset }] = createSmartState(0, { persist: true, storageKey: 'count', syncTabs: true })
  setCount((n) => n + 1)
  const shown: number = count()
  reset()
  const [user, setUser] = createSmartState(guest, {
    persist: true,
    storageKey: 'user',
    schema: User,
    version: 2,
    migrate: (old, fromVersion) => (fromVersion === 1 ? upgrade(old) : undefined)
  })
  setUser({ name: user().name })
  void shown
}
