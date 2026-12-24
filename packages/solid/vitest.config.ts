import { defineConfig } from 'vitest/config'
import { workspaceAlias } from '../../vitest.shared'

export default defineConfig({
  // Solid's browser build: the node condition would give its server build
  resolve: { alias: workspaceAlias, conditions: ['browser', 'development'] },
  test: { environment: 'happy-dom', exclude: ['tests/solid2/**', 'node_modules/**'] }
})
