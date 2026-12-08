<script setup lang="ts">
const [theme, setTheme] = useSmartState<'light' | 'dark'>('light', {
  persist: true,
  storageKey: 'theme',
  storage: useCookieStorage()
})
const [count, setCount] = useSmartState(0, { persist: true, storageKey: 'count' })
const options: UseSmartStateOptions<number> = { persist: true, storageKey: 'n' }
void options
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">{{ theme }}</button>
  <button @click="setCount((n) => n + 1)">{{ count }}</button>
</template>
