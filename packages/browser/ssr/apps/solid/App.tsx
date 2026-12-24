import { Show } from 'solid-js'
import { createSmartHydrated, createSmartSelector, createSmartState } from '@smart-state/solid'
import { fromOf, INITIAL, KEY, nameOf, optionsOf, seen, text, visit, type PageProps } from '../shared'

export function App(props: PageProps) {
  const [person, setPerson] = createSmartState(INITIAL, optionsOf(props.storage))
  const name = createSmartSelector(KEY, nameOf, undefined, fromOf(props.storage))
  const hydrated = createSmartHydrated(KEY, fromOf(props.storage))
  return (
    <main>
      <p data-testid="value">{seen('value', text(person()))}</p>
      <p data-testid="slice">{seen('slice', name())}</p>
      <p data-testid="status">{seen('status', hydrated() ? 'ready' : 'waiting')}</p>
      <button onClick={() => setPerson(visit)}>visit</button>
      {/* Solid reports an element the server did not send, not one of another tag */}
      <Show when={props.mismatch}>
        <em>browser</em>
      </Show>
    </main>
  )
}
