import { createApp } from 'vue'
import { SmartStatePlugin } from '@smart-state/vue'
import App from './App.vue'

createApp(App).use(SmartStatePlugin).mount('#root')
