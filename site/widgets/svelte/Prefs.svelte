<script lang="ts">
  import { smartState } from "@smart-state/svelte";
  import { ACCENTS, greet, prefsInitial, prefsOptions, type Prefs } from "@/widgets/shared";

  const prefs = smartState<Prefs>(prefsInitial, prefsOptions);
</script>

<div class="prefs">
  <div class="swatches" role="group" aria-label="Accent">
    {#each ACCENTS as accent (accent)}
      <button
        type="button"
        class="swatch"
        data-accent={accent}
        aria-pressed={prefs.current.accent === accent}
        aria-label={accent}
        onclick={() => (prefs.current = { ...prefs.current, accent })}
      ></button>
    {/each}
  </div>
  <label class="field">
    <span class="lbl">Your name</span>
    <input
      class="input"
      maxlength="40"
      placeholder="Type it, then reload"
      value={prefs.current.name}
      oninput={(e) => (prefs.current = { ...prefs.current, name: e.currentTarget.value })}
    />
  </label>
  <div class="pcard" data-accent={prefs.current.accent}>
    <p class="pcard-hi">{greet(prefs.current.name)}</p>
    <p class="pcard-say">Kept in this browser, and the same in every framework on this page.</p>
  </div>
</div>
