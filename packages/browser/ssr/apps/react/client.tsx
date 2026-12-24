import { hydrateRoot } from 'react-dom/client'
import { App } from './App'
import { pageProps } from '../shared'

hydrateRoot(document.getElementById('app')!, <App {...pageProps()} />)
