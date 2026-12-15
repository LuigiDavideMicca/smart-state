// Smoke test: install the packed tarballs (.pack/, from `bun run pack`) with
// npm into fresh apps outside the repository, one per framework, typecheck
// them on TypeScript 5 and build them; render the server-side ones and check
// what they send. Usage: bun scripts/smoke.ts [app…]
import { $ } from 'bun'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const pack = join(root, '.pack')
const templates = join(import.meta.dir, 'smoke')
const work = join(tmpdir(), 'smart-state-smoke')

const tarballs = new Map<string, string>()
for (const file of readdirSync(pack)) {
  const manifest = JSON.parse(await $`tar -xzOf ${file} package/package.json`.cwd(pack).text()) as { name: string }
  tarballs.set(manifest.name, `file:${join(pack, file).replaceAll('\\', '/')}`)
}

const freePort = (): Promise<number> =>
  new Promise((done) => {
    const server = createServer()
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      server.close(() => done(port))
    })
  })

/** Start a server, fetch a page from it, stop it. */
async function fetchFrom(cwd: string, command: string[], env: Record<string, string>, port: number, cookie?: string): Promise<string> {
  const child = Bun.spawn(command, { cwd, env: { ...process.env, ...env }, stdout: 'ignore', stderr: 'pipe' })
  try {
    for (let i = 0; i < 100; i++) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/`, { headers: cookie ? { cookie } : {} })
        return await response.text()
      } catch {
        await Bun.sleep(300)
      }
    }
    throw new Error(`no answer on 127.0.0.1:${port}: ${await new Response(child.stderr).text()}`)
  } finally {
    child.kill()
    await child.exited
  }
}

const expect = (ok: boolean, message: string): void => {
  if (!ok) throw new Error(message)
}

interface App {
  packages: string[]
  steps: (dir: string) => Promise<void>
  /** the oldest Node the app's own toolchain runs on (SvelteKit 3 needs 22) */
  minNode?: number
}

const npm = (dir: string) => (script: string) => $`npm run ${script}`.cwd(dir)

const apps: Record<string, App> = {
  'react-vite': {
    packages: ['@smart-state/core', '@smart-state/react', 'smart-state'],
    steps: async (dir) => {
      await npm(dir)('typecheck')
      await npm(dir)('build')
      await $`node legacy-check.mjs smart-state @smart-state/react useSmartState useSmartSelector getSmartState setSmartState readSmartCookie cookieStorage`.cwd(dir)
      await $`node legacy-check.mjs smart-state/server @smart-state/react/server readSmartCookie cookieStorage`.cwd(dir)
    }
  },
  next: {
    packages: ['@smart-state/core', '@smart-state/react', 'smart-state'],
    steps: async (dir) => {
      await npm(dir)('build')
      await npm(dir)('typecheck')
      const port = await freePort()
      const next = ['node', join(dir, 'node_modules/next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', String(port)]
      const dark = encodeURIComponent('"dark"')
      const html = await fetchFrom(dir, next, {}, port, `theme=${dark}`)
      expect(html.includes('class="dark"'), 'Next.js: the Server Component did not read the theme cookie')
      expect(html.includes('>dark</button>'), 'Next.js: the client component did not render the server value')
      console.log('next: a Server Component read the cookie with @smart-state/react/server; the page rendered dark')
    }
  },
  'vue-vite': {
    packages: ['@smart-state/core', '@smart-state/vue', 'vue-smart-state'],
    steps: async (dir) => {
      await npm(dir)('typecheck')
      await npm(dir)('build')
      await $`node legacy-check.mjs vue-smart-state @smart-state/vue useState cookieStorage readSmartCookie`.cwd(dir)
    }
  },
  nuxt: {
    packages: ['@smart-state/core', '@smart-state/vue', '@smart-state/nuxt', 'nuxt-smart-state'],
    steps: async (dir) => {
      for (const module of ['@smart-state/nuxt', 'nuxt-smart-state']) {
        await $`npm run build`.cwd(dir).env({ ...process.env, SMOKE_NUXT_MODULE: module })
        const port = await freePort()
        const dark = encodeURIComponent('"dark"')
        const html = await fetchFrom(dir, ['node', '.output/server/index.mjs'], { HOST: '127.0.0.1', PORT: String(port), NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port) }, port, `theme=${dark}`)
        expect(html.includes('>dark</button>'), `Nuxt (${module}): useCookieStorage did not render the cookie on the server`)
        console.log(`nuxt (${module}): server-rendered the theme from the request cookie`)
      }
      await npm(dir)('typecheck')
    }
  },
  'solid-vite': {
    packages: ['@smart-state/core', '@smart-state/solid'],
    steps: async (dir) => {
      await npm(dir)('typecheck')
      await npm(dir)('build')
    }
  },
  solid2: {
    packages: ['@smart-state/core', '@smart-state/solid'],
    steps: async (dir) => {
      await npm(dir)('build')
    }
  },
  sveltekit: {
    minNode: 22,
    packages: ['@smart-state/core', '@smart-state/svelte'],
    steps: async (dir) => {
      await $`npx svelte-kit sync`.cwd(dir)
      await npm(dir)('typecheck')
      await npm(dir)('build')
      const port = await freePort()
      const html = await fetchFrom(dir, ['node', 'build'], { HOST: '127.0.0.1', PORT: String(port) }, port)
      expect(/<button[^>]*>0<\/button>/.test(html), 'SvelteKit: the server did not render the initial value')
      console.log('sveltekit: server-rendered the initial value')
    }
  }
}

// the floors of the peer ranges: the same apps, on the oldest versions the
// ranges promise
apps.react18 = { ...apps['react-vite']! }
apps.vue33 = { ...apps['vue-vite']! }
apps.nuxt3 = { ...apps.nuxt! }
// SvelteKit 2: the toolchain of Svelte 5.7's time, which runs on Node 20 too
apps.svelte57 = { ...apps.sveltekit!, minNode: undefined }

// the Node the apps are built with: the one on the PATH, not Bun's
const nodeMajor = Number((await $`node -v`.text()).trim().replace(/^v/, '').split('.')[0])

const only = process.argv.slice(2)
mkdirSync(work, { recursive: true })
const results: string[] = []
let failed = false
for (const [name, app] of Object.entries(apps)) {
  if (only.length > 0 && !only.includes(name)) continue
  if (app.minNode !== undefined && nodeMajor < app.minNode) {
    results.push(`skip  ${name}: its toolchain needs Node ${app.minNode}, this is Node ${nodeMajor}`)
    continue
  }
  const dir = join(work, name)
  rmSync(dir, { recursive: true, force: true })
  cpSync(join(templates, name), dir, { recursive: true })
  // resolved from the app, as the app would
  cpSync(join(templates, 'legacy-check.mjs'), join(dir, 'legacy-check.mjs'))
  const manifestPath = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.dependencies ??= {}
  manifest.overrides ??= {}
  for (const pkg of app.packages) {
    const spec = tarballs.get(pkg)
    if (!spec) throw new Error(`no tarball for ${pkg}: run bun run pack`)
    manifest.dependencies[pkg] = spec
    manifest.overrides[pkg] = spec
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  const started = Date.now()
  try {
    console.log(`\n=== ${name} (${dir})`)
    await $`npm install --no-audit --no-fund --loglevel=error`.cwd(dir)
    await app.steps(dir)
    results.push(`ok    ${name} (${Math.round((Date.now() - started) / 1000)}s)`)
  } catch (error) {
    failed = true
    const output = error instanceof Error && 'stderr' in error ? String((error as { stderr: unknown }).stderr) : ''
    results.push(`FAIL  ${name}: ${error instanceof Error ? error.message : error}\n${output.slice(-2000)}`)
  }
}
console.log(`\n${results.join('\n')}`)
if (!existsSync(work)) mkdirSync(work)
if (failed) process.exit(1)
