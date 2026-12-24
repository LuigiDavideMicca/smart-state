import { svelte } from '@sveltejs/vite-plugin-svelte'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

// Every adapter from its sources, sharing one @smart-state/core module, as in
// an app that uses several frameworks.
const alias = {
  '@smart-state/core/internal': source('../core/src/internal.ts'),
  '@smart-state/core/idb': source('../core/src/idb.ts'),
  '@smart-state/core/serializers': source('../core/src/serializers.ts'),
  '@smart-state/core/crypto': source('../core/src/crypto.ts'),
  '@smart-state/core/devtools': source('../core/src/devtools.ts'),
  '@smart-state/core/lite': source('../core/src/lite.ts'),
  '@smart-state/core/url': source('../core/src/url.ts'),
  '@smart-state/core/compress': source('../core/src/compress.ts'),
  '@smart-state/core/history': source('../core/src/history.ts'),
  '@smart-state/core': source('../core/src/index.ts'),
  '@smart-state/react/server': source('../react/src/server.ts'),
  '@smart-state/react/lite': source('../react/src/lite.ts'),
  '@smart-state/react': source('../react/src/index.ts'),
  '@smart-state/vue/lite': source('../vue/src/lite.ts'),
  '@smart-state/vue': source('../vue/src/index.ts'),
  '@smart-state/nuxt/runtime': source('../nuxt/src/runtime/useSmartState.ts'),
  '#app': source('../nuxt/tests/nuxt-app.ts'),
  '@smart-state/solid/lite': source('../solid/src/lite.ts'),
  '@smart-state/solid': source('../solid/src/index.ts'),
  '@smart-state/svelte/lite': source('../svelte/src/lite.ts'),
  '@smart-state/svelte': source('../svelte/src/index.ts')
}

export default defineConfig({
  plugins: [svelte()],
  resolve: { alias },
  test: {
    projects: [
      {
        extends: true,
        // the browser builds of Solid and Svelte
        resolve: { conditions: ['browser', 'development'] },
        test: {
          name: 'browser',
          environment: 'happy-dom',
          include: ['tests/*.test.ts'],
          // memory.test.ts measures the heap after a full collection
          execArgv: ['--expose-gc']
        }
      },
      {
        extends: true,
        test: { name: 'server', environment: 'node', include: ['tests/server/*.test.{ts,tsx}'] }
      }
    ]
  }
})
