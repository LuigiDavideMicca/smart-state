<script setup lang="ts">
// the same state on a route rendered once for everyone (routeRules: swr)
const [theme, setTheme] = useSmartState('light', { persist: true, storageKey: 'theme', storage: useCookieStorage() })
const rendered = useState('rendered', () => Math.random().toString(36).slice(2))
</script>

<template>
  <main>
    <p data-testid="value">{{ seen('value', theme) }}</p>
    <p data-testid="rendered">{{ rendered }}</p>
    <button @click="setTheme('blue')">set</button>
  </main>
</template>
