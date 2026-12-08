<script lang="ts">
  import { smartState } from "@smart-state/svelte";
  import { tabsOptions } from "@/widgets/shared";

  const n = smartState(0, tabsOptions);
</script>

<div class="tabs">
  <output class="tabs-n" aria-live="polite">{n.current}</output>
  <div class="tabs-btns">
    <button type="button" class="btn" aria-label="Minus one" onclick={() => n.current--}>−1</button>
    <button type="button" class="btn primary" aria-label="Plus one" onclick={() => n.current++}>+1</button>
    <button type="button" class="btn ghost" onclick={n.reset}>Reset</button>
  </div>
</div>
