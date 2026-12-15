// The 1.0 public surface of @smart-state/core: what semver covers. Anything
// else the adapters need lives in @smart-state/core/internal.
import { expect, test } from 'bun:test'

const PUBLIC = [
  'COOKIE_LIMIT',
  'clearSmartState',
  'cookieStorage',
  'createSmartState',
  'getSmartState',
  'isClient',
  'json',
  'readSmartCookie',
  'readSmartCookieAsync',
  'resetSmartState',
  'setSmartState',
  'subscribeSmartState'
]

test('public entry exports exactly the 1.0 list', async () => {
  const entry = await import('../src/index')
  expect(Object.keys(entry).sort()).toEqual([...PUBLIC].sort())
})

test('internal entry exports the plumbing', async () => {
  const internal = await import('../src/internal')
  for (const name of ['smartStore', 'localStore', 'releaseStore', 'bindSmartState', 'watchSmartState', 'peekSmartState', 'joinChannel', 'decodeStored', 'encodeEnvelope', 'cookieValue']) {
    expect(typeof (internal as Record<string, unknown>)[name]).toBe('function')
  }
})
