# The site of the smart-state family

[smart-state.luigimicca.com](https://smart-state.luigimicca.com) is a [borgo](https://borgo.luigimicca.com) app: one site for `@smart-state/react`, `/vue`, `/nuxt`, `/solid`, `/svelte` and `/core`. Its demos run the packages of this repository, in the framework the reader picks.

The same app is also the site of each framework, written for that framework's developers: [react-](https://react-smart-state.luigimicca.com), [vue-](https://vue-smart-state.luigimicca.com), [nuxt-](https://nuxt-smart-state.luigimicca.com), [solid-](https://solid-smart-state.luigimicca.com) and [svelte-smart-state.luigimicca.com](https://svelte-smart-state.luigimicca.com). They are all cross-linked: a family bar on top of every framework site, the picker and the switcher of the family's site, the footers.

- **Which site** a process serves is `SITE` in its environment: `family` (when unset), `react`, `vue`, `nuxt`, `solid` or `svelte`. The names, hosts and Umami ids are in `lib/sites.ts`; `lib/site.ts` reads `SITE` and gives `ORIGIN`, under which the canonical links, sitemap, robots.txt, feed and social cards are written. One image runs any of them.
- **A framework's site** has the same pages files: each page asks `IS_FAMILY` and renders the family's version or the framework's. Its words are its own, in `sites/<framework>/`: `copy.ts` (the home page, the guide's list, the titles), `docs/*.md` (its guide), `examples.md` and, for the packages that had another name, `migrate.md`. Its home is `components/FwHome.tsx`, its frame `components/ChildChrome.tsx`; it wears its framework's colour from the HTML (`data-page-fw` on the frame), and its demos are the family's, fixed to its framework. `/examples` exists only there; `/react` and the like lead to the framework's own site.
- **llms.txt** and the visit counter are generated with the content: `public/llms/<site>.txt` (the caddy in front answers `/llms.txt` with the host's own) and `public/counter.js`, which loads Umami with the id of the host the page is on.

- **The reader's framework** is a smart-state (`smart-state-site:framework`), held by the picker in the nav and the switcher on the home page. Every sample and table exists once per framework in the HTML; CSS shows the reader's from `<html data-fw>`, which `public/theme.js` sets before the first paint (from storage, from a framework's own page `/vue`, or from `?fw=vue`). The site takes that framework's colour.
- **Pages** (`pages/`) export `hydrate = false` and `revalidate`: no page bundle, rendered once an hour. `[fw].tsx` is a page per framework; `docs/[slug].tsx` and `docs/api/[pkg].tsx` the guide and the API reference; `migrate.tsx`, `changelog.tsx`.
- **Islands** (`islands/`) are what moves: `Orbit` (the hero: five frameworks on one key), `Demo` (a demo in the reader's framework), `Switcher`, `FwPick` and `ThemeToggle` (both named in the layout, so every page gets the islands script), and `Visit` (a framework's page picks it).
- **The demos** (`widgets/`) exist once per framework, with the same keys and options (`widgets/shared.ts`): React components rendered by the islands; Vue render functions, Solid with `solid-js/h`, Svelte components compiled ahead of time by `scripts/svelte.ts`, and plain DOM for vanilla, each a chunk loaded on demand (`widgets/mount.ts`). They share the page's one `@smart-state/core`, so all of them read and write the same stores. No template compiler, no `eval`: they run under borgo's strict CSP.
- **The packages** are the published ones: `@smart-state/core`, `/react`, `/vue`, `/solid` and `/svelte` are dependencies in `package.json`, installed from npm like in anybody's app, and each framework resolves once, from the site's `node_modules`.
- **Content**: `scripts/content.ts` renders the guide in `docs/` (a run of ` ```lang fw=react ` blocks becomes one set with a tab per framework), the packages' `CHANGELOG.md`, the samples in `lib/snippets.ts`, and measures each package's size, into `content.gen.ts`. A link inside the site that leads nowhere fails the build.
- **borgo 1.3**: self-hosted fonts, a social card per page (`lib/card.tsx`), `sitemap.ts`, `robots.ts`, the releases feed (`feeds.ts`). The address is one constant, `ORIGIN` in `lib/site.ts`.

```bash
bun install
go mod tidy
bun run dev              # http://localhost:3000, the family's site
SITE=vue bun run dev     # the Vue site
bun run typecheck
bun run build && bun run start
node scripts/e2e.ts http://127.0.0.1:3000   # every page, the switcher, two tabs, the hero, a ttl
```

Checks in a real browser, against a running build on 127.0.0.1. Each check asks the server which site it is and checks that site's pages (a framework site's are the ones its sitemap lists), so run them once per site, each started with its `SITE`:

```bash
node scripts/e2e.ts http://127.0.0.1:3000      # every page, the switcher, two tabs, the hero, a ttl
node scripts/demos.ts http://127.0.0.1:3000    # every demo mounts in every framework, phone and desktop, light and dark
node scripts/layout.ts http://127.0.0.1:3000   # phones 360/393/430, light and dark, every framework, scrolled top to bottom: no sideways scroll, nothing past the edge, copy buttons clear of the code
```

**A new release** of the packages reaches the site through `package.json` (`^0.5.0`): bump the range for a new minor, run `bun install` and commit `bun.lock`.

The image is built from the root of the repository, because the site reads the packages:

```bash
docker build -f site/Dockerfile -t smart-state-site .
docker run --rm -p 127.0.0.1:3000:3000 smart-state-site
docker run --rm -e SITE=svelte -p 127.0.0.1:3001:3000 smart-state-site
```

`deploy/` holds what runs it in production: a compose file with six small containers of the one image on the `sites` network, each with its `SITE`, and the blocks piazza's caddy needs (`Caddyfile.snippet`). Every address the old React, Vue and Nuxt sites had is a page of the new sites, so none needs a redirect.

The site is no package and no workspace: the packages' builds, tests and releases leave `site/` out.
