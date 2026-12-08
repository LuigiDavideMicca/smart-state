<script setup lang="ts">
import { ref } from 'vue'
import { cookieStorage, readSmartCookie, useState } from '@smart-state/vue'
import { useState as useLegacy } from 'vue-smart-state'

const user = ref('ada')
const [theme, setTheme] = useState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme', syncTabs: 'broadcast' })
const [draft] = useState('', { persist: true, storageKey: () => `draft:${user.value}`, writeDebounce: 300 })
const [count, setCount, { reset }] = useLegacy(0, { persist: true, storageKey: 'count', storage: cookieStorage() })
const fromCookie: number | undefined = readSmartCookie<number>(document.cookie, 'count')
</script>

<template>
  <button @click="setTheme(theme === 'light' ? 'dark' : 'light')">{{ theme }}</button>
  <button @click="setCount((n) => n + 1)">{{ count }}</button>
  <button @click="reset">reset</button>
  <input v-model="draft" />
  <p>{{ fromCookie }}</p>
</template>
