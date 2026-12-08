# The site of the smart-state family

[smart-state.luigimicca.com](https://smart-state.luigimicca.com) is a [borgo](https://borgo.luigimicca.com) app: one site for `@smart-state/react`, `/vue`, `/nuxt`, `/solid`, `/svelte` and `/core`. Its demos run the packages of this repository, in the framework the reader picks.

- **The reader's framework** is a smart-state (`smart-state-site:framework`), held by the picker in the nav and the switcher on the home page. Every sample and table exists once per framework in the HTML; CSS shows the reader's from `<html data-fw>`, which `public/theme.js` sets before the first paint (from storage, from a framework's own page `/vue`, or from `?fw=vue`). The site takes that framework's colour.
- **Pages** (`pages/`) export `hydrate = false` and `revalidate`: no page bundle, rendered once an hour. `[fw].tsx` is a page per framework; `docs/[slug].tsx` and `docs/api/[pkg].tsx` the guide and the API reference; `migrate.tsx`, `changelog.tsx`.
- **Islands** (`islands/`) are what moves: `Orbit` (the hero: five frameworks on one key), `Demo` (a demo in the reader's framework), `Switcher`, `FwPick` and `ThemeToggle` (both named in the layout, so every page gets the islands script), and `Visit` (a framework's page picks it).
- **The demos** (`widgets/`) exist once per framework, with the same keys and options (`widgets/shared.ts`): React components rendered by the islands; Vue render functions, Solid with `solid-js/h`, Svelte components compiled ahead of time by `scripts/svelte.ts`, and plain DOM for vanilla, each a chunk loaded on demand (`widgets/mount.ts`). They share the page's one `@smart-state/core`, so all of them read and write the same stores. No template compiler, no `eval`: they run under borgo's strict CSP.
- **The packages** are the repository's own sources: `scripts/vendor.ts` copies `../packages/*/src` into `pkg/` before every build, and `tsconfig.json` maps `@smart-state/*` there, so each framework resolves once, from the site's `node_modules`.
- **Content**: `scripts/content.ts` renders the guide in `docs/` (a run of ` ```lang fw=react ` blocks becomes one set with a tab per framework), the packages' `CHANGELOG.md`, the samples in `lib/snippets.ts`, and measures each package's size, into `content.gen.ts`. A link inside the site that leads nowhere fails the build.
- **borgo 1.3**: self-hosted fonts, a social card per page (`lib/card.tsx`), `sitemap.ts`, `robots.ts`, the releases feed (`feeds.ts`). The address is one constant, `ORIGIN` in `lib/site.ts`.

```bash
bun install
go mod tidy
bun run dev              # http://localhost:3000
bun run typecheck
bun run build && bun run start
node scripts/e2e.ts http://127.0.0.1:3000   # every page, the switcher, two tabs, the hero, a ttl
```

Checks in a real browser, against a running build on 127.0.0.1:

```bash
node scripts/e2e.ts http://127.0.0.1:3000      # every page, the switcher, two tabs, the hero, a ttl
node scripts/demos.ts http://127.0.0.1:3000    # every demo mounts in every framework, phone and desktop, light and dark
node scripts/layout.ts http://127.0.0.1:3000   # phones: no sideways scroll, copy buttons clear of the code
```

**Launch day**, once 0.5.0 is on npm: apply the commit on the `family/site-npm` branch (the demos move from the repository's sources to the published packages; it also sets `LAUNCHED` in `lib/site.ts` to `true`, which drops "coming soon"), then run `bun install` in `site/` and commit the updated `bun.lock`: until the packages are published it cannot list them.

The image is built from the root of the repository, because the site reads the packages:

```bash
docker build -f site/Dockerfile -t smart-state-site .
docker run --rm -p 127.0.0.1:3000:3000 smart-state-site
```

`deploy/` holds what runs it in production: a compose file with one container on the `sites` network, the block piazza's caddy needs (`Caddyfile.snippet`), and the redirects of the old `vue-smart-state.luigimicca.com` and `nuxt-smart-state.luigimicca.com` names (`Caddyfile.redirects.snippet`), prepared but not applied.

The site is no package and no workspace: the packages' builds, tests and releases leave `site/` out.
