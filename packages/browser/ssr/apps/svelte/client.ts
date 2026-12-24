import { hydrate } from 'svelte'
import App from './App.svelte'
import { pageProps } from '../shared'

hydrate(App, { target: document.getElementById('app')!, props: pageProps() })
