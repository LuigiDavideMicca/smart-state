// Tests run against the sources of the workspace packages, not their builds:
// one module per package, as in an app, and no build step before a test run.
import { fileURLToPath } from 'node:url'

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

export const workspaceAlias: Record<string, string> = {
  // the subpath first: an alias also matches what starts with its key
  '@smart-state/core/internal': source('./packages/core/src/internal.ts'),
  '@smart-state/core/idb': source('./packages/core/src/idb.ts'),
  '@smart-state/core/serializers': source('./packages/core/src/serializers.ts'),
  '@smart-state/core/crypto': source('./packages/core/src/crypto.ts'),
  '@smart-state/core/devtools': source('./packages/core/src/devtools.ts'),
  '@smart-state/core/lite': source('./packages/core/src/lite.ts'),
  '@smart-state/core/url': source('./packages/core/src/url.ts'),
  '@smart-state/core/compress': source('./packages/core/src/compress.ts'),
  '@smart-state/core/history': source('./packages/core/src/history.ts'),
  '@smart-state/core': source('./packages/core/src/index.ts'),
  '@smart-state/vue/lite': source('./packages/vue/src/lite.ts'),
  '@smart-state/vue': source('./packages/vue/src/index.ts')
}
