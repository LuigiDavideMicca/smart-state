<script lang="ts">
  import { smartState } from "@smart-state/svelte";
  import { bump, memoryInitial, memoryOptions, type Memory } from "@/widgets/shared";

  const memory = smartState<Memory>(memoryInitial, memoryOptions);
</script>

<output class="mnode-n">{memory.current.n}</output>
<button type="button" class="mnode-plus" aria-label="Add one, from Svelte" onclick={() => memory.set(bump("svelte"))}>+1</button>
