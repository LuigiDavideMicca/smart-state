<script lang="ts">
  import { smartState } from '@smart-state/svelte'

  const count = smartState(3, { persist: true, storageKey: 'ssr-count', syncTabs: 'broadcast' })
</script>

<p>{count.current}</p>
