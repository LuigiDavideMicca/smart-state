import { renderToString } from 'react-dom/server'
import { App } from './App'
import type { PageProps } from '../shared'

export const render = (props: PageProps): string => renderToString(<App {...props} />)
