// Tests run against the sources of the workspace packages, not their builds:
// one module per package, as in an app, and no build step before a test run.
import { fileURLToPath } from 'node:url'

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

export const workspaceAlias: Record<string, string> = {
  '@smart-state/core': source('./packages/core/src/index.ts'),
  '@smart-state/vue': source('./packages/vue/src/index.ts')
}
