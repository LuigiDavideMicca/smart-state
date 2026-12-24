<script setup lang="ts">
import { indexedDBStorage } from '@smart-state/core/idb'

const storage = indexedDBStorage()
const [person, setPerson] = useSmartState({ name: 'initial', visits: 0 }, { persist: true, storageKey: 'person', storage })
const name = useSmartSelector('person', (value: { name: string } | undefined) => value?.name ?? 'none', undefined, { storage })
const hydrated = useSmartHydrated('person', { storage })
</script>

<template>
  <main>
    <p data-testid="value">{{ seen('value', `${person.name}:${person.visits}`) }}</p>
    <p data-testid="slice">{{ seen('slice', name) }}</p>
    <p data-testid="status">{{ seen('status', hydrated ? 'ready' : 'waiting') }}</p>
    <button @click="setPerson((current) => ({ name: 'clicked', visits: current.visits + 1 }))">visit</button>
  </main>
</template>
