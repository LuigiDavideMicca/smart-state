<script setup lang="ts">
const [session, setSession] = useSmartState(
  { user: 'nobody', token: 'none' },
  {
    persist: true,
    storageKey: 'session',
    storage: useCookieStorage(),
    partialize: ({ user }) => ({ user })
  }
)
if (import.meta.server) setSession({ user: 'ada', token: 'secret-token' })
</script>

<template>
  <p data-testid="value">{{ seen('value', session.user) }}</p>
</template>
