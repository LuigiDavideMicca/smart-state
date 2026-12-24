<script setup lang="ts">
// a cached route whose render sets the state: the server answers with Set-Cookie
const [visits, setVisits] = useSmartState(0, { persist: true, storageKey: 'visits', storage: useCookieStorage() })
if (import.meta.server) setVisits((count) => count + 1)
</script>

<template>
  <p data-testid="value">{{ seen('value', String(visits)) }}</p>
</template>
