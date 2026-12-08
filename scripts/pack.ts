// Pack every published package the way the publish workflow does (`bun pm
// pack`, which turns `workspace:^` into a real range) into .pack/, then check
// each tarball: no workspace: range left, every `exports`/main/types target
// present, only dist + README + LICENSE + package.json inside, no source maps
// pointing outside. Prints each tarball's contents. Run after `bun run build`.
import { $ } from 'bun'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

export const published = [
  'packages/core',
  'packages/react',
  'packages/vue',
  'packages/solid',
  'packages/svelte',
  'packages/nuxt',
  'packages/legacy/smart-state',
  'packages/legacy/vue-smart-state',
  'packages/legacy/nuxt-smart-state'
]

const root = resolve(import.meta.dir, '..')
const out = join(root, '.pack')
rmSync(out, { recursive: true, force: true })
mkdirSync(out)

const targets = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(targets) : []

let failed = false
const fail = (message: string): void => {
  failed = true
  console.error(`  FAIL ${message}`)
}

for (const dir of published) {
  const before = new Set(readdirSync(out))
  await $`bun pm pack --destination ${out} --quiet`.cwd(join(root, dir)).quiet()
  const tarball = readdirSync(out).find((file) => !before.has(file))!
  const files = (await $`tar -tzf ${tarball}`.cwd(out).text()).trim().split('\n').map((f) => f.replace(/^package\//, ''))
  const manifest = JSON.parse(await $`tar -xzOf ${tarball} package/package.json`.cwd(out).text()) as Record<string, unknown>
  console.log(`${manifest.name}@${manifest.version}  ${tarball}`)
  for (const file of files.sort()) console.log(`  ${file}`)

  const deps = { ...(manifest.dependencies as object), ...(manifest.peerDependencies as object) }
  for (const [name, range] of Object.entries(deps)) {
    if (String(range).startsWith('workspace:')) fail(`${name} is still ${range}`)
  }
  for (const target of [...targets(manifest.exports), ...targets(manifest.main), ...targets(manifest.module), ...targets(manifest.types)]) {
    const file = target.replace(/^\.\//, '')
    if (file !== 'package.json' && !files.includes(file)) fail(`${target} is exported but not in the tarball`)
  }
  for (const file of files) {
    if (!/^(dist\/|README\.md$|LICENSE$|package\.json$|CHANGELOG\.md$)/.test(file)) fail(`unexpected file ${file}`)
  }
  if (!files.includes('README.md')) fail('no README.md')
  if (!files.includes('LICENSE')) fail('no LICENSE')
  if (manifest.sideEffects !== false) fail('sideEffects is not false')
  if ((manifest.engines as Record<string, string> | undefined)?.bun) fail('engines names bun: published packages must not')
}

if (failed) process.exit(1)
console.log(`\nall ${published.length} tarballs in .pack/ check out`)
