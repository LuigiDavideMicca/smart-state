import { createSSRApp } from 'vue'
import { App } from './App'
import { pageProps } from '../shared'

createSSRApp(App, { ...pageProps() }).mount('#app')
