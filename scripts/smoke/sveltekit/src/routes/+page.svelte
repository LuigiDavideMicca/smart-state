<script lang="ts">
  import { smartState } from '@smart-state/svelte'
  import { theme } from './theme.svelte'

  const count = smartState(0, { persist: true, storageKey: 'count', syncTabs: 'broadcast' })
  const doubled = $derived(count.current * 2)
</script>

<button onclick={() => (count.current += 1)}>{count.current}</button>
<p>{doubled}</p>
<button onclick={() => theme.set(theme.current === 'light' ? 'dark' : 'light')}>{$theme}</button>
<button onclick={count.reset}>reset</button>
