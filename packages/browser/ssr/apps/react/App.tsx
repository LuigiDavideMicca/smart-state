import { useSmartHydrated, useSmartSelector, useSmartState } from '@smart-state/react'
import { fromOf, INITIAL, KEY, nameOf, optionsOf, seen, text, visit, type PageProps } from '../shared'

export function App({ storage, mismatch }: PageProps) {
  const [person, setPerson] = useSmartState(INITIAL, optionsOf(storage))
  const name = useSmartSelector(KEY, nameOf, undefined, fromOf(storage))
  const hydrated = useSmartHydrated(KEY, fromOf(storage))
  return (
    <main>
      <p data-testid="value">{seen('value', text(person))}</p>
      <p data-testid="slice">{seen('slice', name)}</p>
      <p data-testid="status">{seen('status', hydrated ? 'ready' : 'waiting')}</p>
      <button onClick={() => setPerson(visit)}>visit</button>
      {mismatch ? <em>browser</em> : <strong>server</strong>}
    </main>
  )
}
