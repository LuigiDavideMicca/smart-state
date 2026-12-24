<script setup lang="ts">
const [person, setPerson] = useSmartState({ name: 'initial', visits: 0 }, { persist: true, storageKey: 'person' })
const name = useSmartSelector('person', (value: { name: string } | undefined) => value?.name ?? 'none')
const hydrated = useSmartHydrated('person')
</script>

<template>
  <main>
    <p data-testid="value">{{ seen('value', `${person.name}:${person.visits}`) }}</p>
    <p data-testid="slice">{{ seen('slice', name) }}</p>
    <p data-testid="status">{{ seen('status', hydrated ? 'ready' : 'waiting') }}</p>
    <button @click="setPerson((current) => ({ name: 'clicked', visits: current.visits + 1 }))">visit</button>
  </main>
</template>
