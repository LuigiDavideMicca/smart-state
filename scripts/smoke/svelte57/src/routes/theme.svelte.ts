import { smartState } from '@smart-state/svelte'

export const theme = smartState<'light' | 'dark'>('light', { persist: true, storageKey: 'theme' })
