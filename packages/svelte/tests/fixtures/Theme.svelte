<script lang="ts">
  import { smartState } from '../../src/index'
  const theme = smartState('light', { persist: true, storageKey: 'svelte-ssr-theme' })
</script>

<a class={theme.current} href={`/${theme.current}`}>{theme.current}</a>
