<script setup lang="ts">
// the states the payload does not carry: a key that is a getter, and payloadKey: false
const [theme] = useSmartState('light', { persist: true, storageKey: () => 'theme', storage: useCookieStorage() })
const [alone] = useSmartState('light', { persist: true, storageKey: 'alone', storage: useCookieStorage(), payloadKey: false })
</script>

<template>
  <main>
    <p data-testid="value">{{ seen('value', theme) }}</p>
    <p data-testid="alone">{{ seen('alone', alone) }}</p>
  </main>
</template>
