import { hydrate } from 'solid-js/web'
import { App } from './App'
import { pageProps } from '../shared'

const props = pageProps()
hydrate(() => <App {...props} />, document.getElementById('app')!)
