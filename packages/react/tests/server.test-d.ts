// Type-level checks for `smart-state/server`: run `bunx tsc --noEmit -p .`.
import { readSmartCookie as rootReadSmartCookie, setSmartState } from '@smart-state/react'
import { cookieStorage, readSmartCookie, type DecodeOptions, type StorageLike } from '@smart-state/react/server'

// Augmenting the root module types the server entry's readSmartCookie too.
declare module '@smart-state/react' {
  interface SmartStateRegistry {
    __serverEntryCheck: 'a' | 'b'
  }
}

export function serverEntryTypes(cookie: string | null): void {
  const typed: 'a' | 'b' | undefined = readSmartCookie(cookie, '__serverEntryCheck')
  // @ts-expect-error a registered key reads as its registered type, not number
  const wrong: number | undefined = readSmartCookie(cookie, '__serverEntryCheck')
  const generic: { n: number } | undefined = readSmartCookie<{ n: number }>(cookie, 'other', { version: 2 })
  const options: DecodeOptions<string> = { parse: (v) => String(v) }
  const parsed: string | undefined = readSmartCookie(cookie, 'other', options)
  const storage: StorageLike = cookieStorage({ days: 1 })
  // Same declarations as the root entry.
  const same: typeof rootReadSmartCookie = readSmartCookie
  void [typed, wrong, generic, parsed, storage, same]

  // README "Typed keys": inference, not enforcement. A registered value is
  // accepted, and a wrong one still compiles through the string overload.
  setSmartState('__serverEntryCheck', 'a')
  setSmartState('__serverEntryCheck', (current) => (current === 'a' ? 'b' : 'a'))
  setSmartState('__serverEntryCheck', 'blue')
}
