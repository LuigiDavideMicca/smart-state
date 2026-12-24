<script setup lang="ts">
const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme', storage: useCookieStorage() })
</script>

<template>
  <main>
    <p data-testid="value">{{ seen('value', theme) }}</p>
    <button @click="setTheme('blue')">set</button>
  </main>
</template>
