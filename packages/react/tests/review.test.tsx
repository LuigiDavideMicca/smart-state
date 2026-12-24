import { act, cleanup, render } from '@testing-library/react'
import { StrictMode, useMemo } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { resetStores } from '@smart-state/core/internal'
import * as core from '@smart-state/core'
import { useSmartState, useSmartSelector } from '../src/index'
beforeEach(() => { resetStores(); localStorage.clear() }); afterEach(() => { cleanup(); vi.restoreAllMocks() })
const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
it('RP: another storage object (another account) is another state', () => {
  const alice = mem(), bob = mem(); alice.m.set('note', '"alice"'); bob.m.set('note', '"bob"')
  let set!: (v: string) => void
  const App = ({ user }: { user: typeof alice }) => { const [v, s] = useSmartState('', { persist: true, storageKey: 'note', storage: user }); set = s; return <p>{v}</p> }
  const { container, rerender } = render(<App user={alice} />)
  rerender(<App user={bob} />)
  console.log('RP shows', container.textContent)
  act(() => set('typed by bob'))
  expect([alice.m.get('note'), bob.m.get('note')]).toEqual(['"alice"', '"typed by bob"'])
})
it('RS: strict mode with a selector, no warnings', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  localStorage.setItem('rs', '3')
  core.declareSmartState(0, { persist: true, storageKey: 'rs' })
  const Sel = () => <i>{useSmartSelector<number, number>('rs', (v) => v ?? -1)}</i>
  const Own = () => <b>{useSmartState(0, { persist: true, storageKey: 'rs' })[0]}</b>
  const { container, rerender } = render(<StrictMode><Sel /></StrictMode>)
  rerender(<StrictMode><Sel /><Own /></StrictMode>)
  expect(container.innerHTML).toBe('<i>3</i><b>3</b>')
  expect(warn.mock.calls.flat().join()).toBe('')
})
