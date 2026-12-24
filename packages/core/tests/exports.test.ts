// The public surface of @smart-state/core: what semver covers. Anything
// else the adapters need lives in @smart-state/core/internal.
import { expect, test } from 'bun:test'

const PUBLIC = [
  'COOKIE_LIMIT',
  'clearSmartState',
  'clearSmartStates',
  'configureSmartState',
  'cookieStorage',
  'createSmartState',
  'declareSmartState',
  'fallbackStorage',
  'getSmartState',
  'isClient',
  'json',
  'loadSmartState',
  'memoryStorage',
  'mergeDeep',
  'omit',
  'pauseSmartStates',
  'pick',
  'readSmartCookie',
  'readSmartCookieAsync',
  'resetSmartState', 'refreshStorage', 'migrations', 'throttle',
  'resumeSmartStates',
  'setSmartState',
  'shallowEqual',
  'smartStateKeys',
  'subscribeSmartState'
]

test('public entry exports exactly this list', async () => {
  const entry = await import('../src/index')
  expect(Object.keys(entry).sort()).toEqual([...PUBLIC].sort())
})

test('internal entry exports the plumbing', async () => {
  const internal = await import('../src/internal')
  for (const name of ['smartStore', 'localStore', 'bindSmartState', 'watchSmartState', 'peekSmartState', 'storedKey', 'useFull', 'useLite', 'onClient', 'decodeStored', 'encodeEnvelope', 'cookieValue']) {
    expect(typeof (internal as Record<string, unknown>)[name]).toBe('function')
  }
})
