<script lang="ts">
  import { smartState } from '../../src/index'
  let { storageKey }: { storageKey: string } = $props()
  const count = smartState(0, { persist: true, storageKey })
</script>

<button onclick={() => count.update((n) => n + 1)}>{$count}</button>
