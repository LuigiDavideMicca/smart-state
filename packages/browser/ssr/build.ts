// Server-rendered pages, one per binding and storage: the HTML comes from the
// framework's own server renderer, the script of the page hydrates the same
// component. Written to dist/ssr, next to the pages `vite build` makes there.
// Development builds of the frameworks: those report hydration mismatches.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { build, createServer, type InlineConfig } from 'vite'
import solid from 'vite-plugin-solid'

process.env.NODE_ENV = 'development'

const here = dirname(fileURLToPath(import.meta.url))
const source = (path: string): string => resolve(here, '../..', path)
const { workspaceAlias } = (await import(new URL('../../../vitest.shared.ts', import.meta.url).href)) as {
  workspaceAlias: Record<string, string>
}

interface ServerEntry {
  render: (props: { storage: string; mismatch: boolean }) => string | Promise<string>
  head?: () => string
}
// in apps/, not in the root: there "svelte/server" would name our file
const entries = { react: 'tsx', vue: 'ts', solid: 'tsx', svelte: 'ts' }
const storages = ['local', 'idb']

const config: InlineConfig = {
  configFile: false,
  root: here,
  mode: 'development',
  logLevel: 'warn',
  // Vue warns when a bundler leaves its flags out
  define: { __VUE_OPTIONS_API__: 'true', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true' },
  plugins: [solid({ ssr: true, hot: false, include: /[\\/]apps[\\/]solid[\\/].*\.tsx$/ }), svelte({ configFile: false })],
  resolve: {
    alias: {
      ...workspaceAlias,
      '@smart-state/react': source('react/src/index.ts'),
      '@smart-state/solid': source('solid/src/index.ts'),
      '@smart-state/svelte': source('svelte/src/index.ts')
    }
  }
}

const pages = resolve(here, 'pages')
await rm(pages, { recursive: true, force: true })
await mkdir(pages, { recursive: true })

const server = await createServer({ ...config, appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null } })
const input: Record<string, string> = {}
try {
  for (const [name, extension] of Object.entries(entries)) {
    const entry = (await server.ssrLoadModule(`/apps/${name}/server.${extension}`)) as ServerEntry
    for (const storage of storages) {
      const app = await entry.render({ storage, mismatch: false })
      const file = resolve(pages, `${name}-${storage}.html`)
      // the inline script keeps the server's elements, to tell hydrating them from replacing them
      await writeFile(
        file,
        `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><link rel="icon" href="data:,"><title>${name}</title>${entry.head?.() ?? ''}</head>
  <body data-storage="${storage}">
    <div id="app">${app}</div>
    <script>window.serverElements = [...document.querySelectorAll('#app *')]</script>
    <script type="module" src="../apps/${name}/client.${extension}"></script>
  </body>
</html>
`
      )
      input[`${name}-${storage}`] = file
    }
  }
} finally {
  await server.close()
}

await build({
  ...config,
  base: '/ssr/',
  build: { outDir: resolve(here, '../dist/ssr'), emptyOutDir: true, minify: false, rollupOptions: { input } }
})
