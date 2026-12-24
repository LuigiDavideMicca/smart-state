<script lang="ts">
  import { smartSelector, smartState } from '@smart-state/svelte'
  import { smartState as liteState } from '@smart-state/svelte/lite'
  import { theme } from './theme.svelte'

  const count = smartState(0, { persist: true, storageKey: 'count', syncTabs: 'broadcast' })
  const side = liteState('left', { persist: true, storageKey: 'side' })
  const parity = smartSelector<number, string>('count', (n) => ((n ?? 0) % 2 ? 'odd' : 'even'))
  const doubled = $derived(count.current * 2)
</script>

<button onclick={() => (count.current += 1)}>{count.current}</button>
<p>{doubled} {side.current} {parity.current}</p>
<button onclick={() => theme.set(theme.current === 'light' ? 'dark' : 'light')}>{$theme}</button>
<button onclick={count.reset}>reset</button>
