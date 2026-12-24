import { render as renderSvelte } from 'svelte/server'
import App from './App.svelte'
import type { PageProps } from '../shared'

export const render = (props: PageProps): string => renderSvelte(App, { props }).body
