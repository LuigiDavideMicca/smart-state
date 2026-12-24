// Alone in its file: whether the page came from a server is looked up once.
import { flushSync } from 'svelte'
import { expect, it } from 'vitest'
import { smartState } from '../src/index'

const wait = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const options = (storageKey: string) => ({ persist: true as const, storageKey })
const follow = (read: () => unknown): { seen: unknown[]; stop: () => void } => {
  const seen: unknown[] = []
  const stop = $effect.root(() => {
    $effect(() => void seen.push(read()))
  })
  flushSync()
  return { seen, stop }
}

it('a state made in a module shows the server value while hydrating, then the stored one', async () => {
  document.body.innerHTML = '<div><!--[--><p>light</p><!--]--></div>'
  localStorage.setItem('v7', '"dark"')
  const theme = smartState('light', options('v7'))
  expect(theme.current).toBe('dark') // module code reads the real value
  const { seen, stop } = follow(() => theme.current)
  expect(seen).toEqual(['light'])
  await wait()
  flushSync()
  expect(seen).toEqual(['light', 'dark'])
  stop()
})
