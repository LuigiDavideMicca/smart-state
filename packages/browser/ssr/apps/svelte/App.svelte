<script module lang="ts">
  import { smartHydrated, smartSelector, smartState } from '@smart-state/svelte'
  import { fromOf, INITIAL, KEY, nameOf, optionsOf, seen, text, visit, type PageProps } from '../shared'

  // made when the module loads, before the component that shows it hydrates
  const shared = smartState('initial', { persist: true, storageKey: 'module' })
</script>

<script lang="ts">
  const { storage, mismatch }: PageProps = $props()
  // the page's storage never changes
  // svelte-ignore state_referenced_locally
  const person = smartState(INITIAL, optionsOf(storage))
  // svelte-ignore state_referenced_locally
  const name = smartSelector(KEY, nameOf, undefined, fromOf(storage))
  // svelte-ignore state_referenced_locally
  const hydrated = smartHydrated(KEY, fromOf(storage))
</script>

<main>
  <p data-testid="value">{seen('value', text(person.current))}</p>
  <p data-testid="slice">{seen('slice', name.current)}</p>
  <p data-testid="status">{seen('status', hydrated.current ? 'ready' : 'waiting')}</p>
  <p data-testid="module">{seen('module', shared.current)}</p>
  <button onclick={() => person.update(visit)}>visit</button>
  <button onclick={() => (shared.current = 'clicked')}>set module</button>
  <!-- Svelte repairs a different {#if} branch without a word; it reports different raw HTML -->
  {@html mismatch ? '<em>browser</em>' : '<strong>server</strong>'}
</main>
