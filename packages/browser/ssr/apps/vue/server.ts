import { renderToString } from '@vue/server-renderer'
import { createSSRApp } from 'vue'
import { App } from './App'
import type { PageProps } from '../shared'

export const render = (props: PageProps): Promise<string> => renderToString(createSSRApp(App, { ...props }))
