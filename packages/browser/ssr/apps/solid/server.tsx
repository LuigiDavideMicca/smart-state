import { generateHydrationScript, renderToString } from 'solid-js/web'
import { App } from './App'
import type { PageProps } from '../shared'

export const render = (props: PageProps): string => renderToString(() => <App {...props} />)
export const head = (): string => generateHydrationScript()
