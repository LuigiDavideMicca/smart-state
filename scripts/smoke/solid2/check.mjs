// Solid 2 (no JSX, so no compiler): the binding's browser path, with a
// minimal window and localStorage, run under the "browser" condition.
const data = new Map()
globalThis.window = globalThis
globalThis.localStorage = {
  getItem: (k) => (data.has(k) ? data.get(k) : null),
  setItem: (k, v) => void data.set(k, String(v)),
  removeItem: (k) => void data.delete(k)
}
globalThis.sessionStorage = globalThis.localStorage
globalThis.addEventListener = () => {}
globalThis.document = { addEventListener: () => {}, visibilityState: 'visible' }

const { createRoot, flush } = await import('solid-js')
const { createSmartState } = await import('@smart-state/solid')

data.set('count', '41')
await new Promise((resolve, reject) => {
  createRoot((dispose) => {
    const [count, setCount] = createSmartState(0, { persist: true, storageKey: 'count' })
    try {
      if (count() !== 41) throw new Error(`read ${count()}, expected 41`)
      setCount((n) => n + 1)
      flush?.()
      if (count() !== 42) throw new Error(`after set ${count()}, expected 42`)
      if (data.get('count') !== '42') throw new Error(`stored ${data.get('count')}`)
      dispose()
      resolve()
    } catch (error) {
      reject(error)
    }
  })
})
console.log('solid 2: read, set and persisted through @smart-state/solid')
