# The site of the smart-state family

[smart-state.luigimicca.com](https://smart-state.luigimicca.com) is a [borgo](https://borgo.luigimicca.com) app: one site for `@smart-state/react`, `/vue`, `/nuxt`, `/solid`, `/svelte` and `/core`. Its demos run the packages of this repository, in the framework the reader picks.

The same app is also the site of each framework, written for that framework's developers: [react-](https://react-smart-state.luigimicca.com), [vue-](https://vue-smart-state.luigimicca.com), [nuxt-](https://nuxt-smart-state.luigimicca.com), [solid-](https://solid-smart-state.luigimicca.com) and [svelte-smart-state.luigimicca.com](https://svelte-smart-state.luigimicca.com). They are all cross-linked: a family bar on top of every framework site, the picker and the switcher of the family's site, the footers.

- **Which site** a request is for is borgo's to decide, from its `Host`: `sites.ts` names the six (`family`, `react`, `vue`, `nuxt`, `solid`, `svelte`), each with its origin, its words and its Umami id, and one process serves them all. A loader, a `head` and a card read the site from their context (`here(site)`), a component with `useSite()`; the canonical links, sitemap, robots.txt, feed, llms.txt and social cards are written under that site's origin. On `127.0.0.1` the site is the family's. `BORGO_SITE=vue` pins a process to one site whatever the host says: an option for a local run or a copy of one site, not how production runs.
- **A framework's site** has the same pages files: each page asks which site it is on and renders the family's version or the framework's. Its words are its own, in `sites/<framework>/`: `copy.ts` (the home page), `docs/*.md` (its guide), `pages/examples.md` and, for the packages that had another name, `pages/migrate.md`. Its home is `components/FwHome.tsx`, its frame `components/ChildChrome.tsx`; it wears its framework's colour from the HTML (`data-page-fw` on the frame), and its demos are the family's, fixed to its framework. `/examples` exists only there; `/react` and the like lead to the framework's own site.
- **llms.txt** is `llms.ts`, one file answering for each site under its origin, and the visit counter is the `analytics` of each site in `sites.ts`: borgo writes Umami's script tag with that site's id into every document, with the nonce.
- **The theme** is `theme.ts`: light, dark, or the system's until the visitor chooses, kept in the `borgo_theme` cookie and written on `<html>` by the server, so no script decides it. `islands/ThemeToggle.tsx` is the button.
- **Numbers**: with `BORGO_METRICS=1`, `BORGO_METRICS_TOKEN` and `BORGO_VITALS=1` (deploy/docker-compose.yml), `/metrics` has the server's numbers and the Web Vitals of real visitors, per site and per route. The footers say so.

- **The reader's framework** is a smart-state (`smart-state-site:framework`), held by the picker in the nav and the switcher on the home page. Every sample and table exists once per framework in the HTML; CSS shows the reader's from `<html data-fw>`, which `public/fw.js` sets before the first paint (from storage, from a framework's own page `/vue`, or from `?fw=vue`). The site takes that framework's colour.
- **Pages** (`pages/`) export `hydrate = false` and `revalidate`: no page bundle, rendered once an hour. `[fw].tsx` is a page per framework; `docs/[slug].tsx` and `docs/api/[pkg].tsx` the guide and the API reference; `migrate.tsx`, `changelog.tsx`.
- **What every page needs a script for** (copy buttons, the phone's menu, sections revealed on scroll, the reader's place in the table of contents) is `client/site.js`, a [client entry](https://borgo.luigimicca.com/docs/client-entries) the layout asks for with `scripts`. `public/fw.js` stays outside the build: it must run before the first paint, and an entry is a module, which runs after the document is parsed.
- **Islands** (`islands/`) are what moves: `Orbit` (the hero: five frameworks on one key), `Demo` (a demo in the reader's framework), `Switcher`, `FwPick`, `ThemeToggle`, and `Visit` (a framework's page picks it).
- **The demos** (`widgets/`) exist once per framework, with the same keys and options (`widgets/shared.ts`): React components rendered by the islands; Vue render functions, Solid with `solid-js/h`, Svelte components compiled by the build (`client.config.ts`, `islands: true`), and plain DOM for vanilla, each a chunk loaded on demand (`widgets/mount.ts`). They share the page's one `@smart-state/core`, so all of them read and write the same stores. No template compiler, no `eval`: they run under borgo's strict CSP.
- **The packages** are the published ones: `@smart-state/core`, `/react`, `/vue`, `/solid` and `/svelte` are dependencies in `package.json`, installed from npm like in anybody's app, and each framework resolves once, from the site's `node_modules`.
- **Content** is `content.ts`, borgo's collections: each site's guide (`docs/` for the family, `sites/<framework>/docs/`), its pages of one article (`sites/<site>/pages/`: `migrate.md`, `examples.md`) and each package's releases, cut from its `CHANGELOG.md`. A page's title, description, place in the sidebar (`group`) and in the reading order (`order`) are its frontmatter. borgo renders them, colours and checks them at build, and rebuilds under `bun run dev` when one is saved; a link to a page or a heading of the guide that is not there fails the build at its file and line. A run of ` ```lang fw=react ` blocks becomes one set with a tab per framework (`guideCode` in `lib/code.ts`): Nuxt reads Vue's block when it has none, and a set without another framework fails the build. `lib/content.ts` reads the collections for the pages.
- **What is measured or coloured apart**: `scripts/samples.ts` colours the samples of `lib/snippets.ts` and the home pages' code, measures each package's size and reads the family's version, into `samples.gen.ts`.
- **borgo 1.4**: `sites.ts`, `llms.ts`, `theme.ts`, self-hosted fonts, a social card per page (`lib/card.tsx`), `sitemap.ts`, `robots.ts`, the releases feed (`feeds.ts`), structured data in `head.jsonLd`, links checked by `href()` against `.borgo/page-routes.d.ts`. No file names an address but `sites.ts`.

```bash
bun install
go mod tidy
bun run dev              # http://localhost:3000, the family's site; http://vue.localhost:3000, the Vue site
bun run typecheck
bun run build && bun run start
node scripts/e2e.ts http://127.0.0.1:3000   # every page, the switcher, two tabs, the hero, a ttl
```

Checks in a real browser, against a running build on 127.0.0.1. One process serves the six sites, and each check names the one it visits with `--site` (the family's when absent): the browser is sent to that site's own name, resolved to this machine, so the server sees the host a visitor sends. A framework site's pages are the ones its sitemap lists. Run them once per site:

```bash
node scripts/e2e.ts http://127.0.0.1:3000 --site=vue      # every page, the theme, the switcher, two tabs, the hero, a ttl
node scripts/demos.ts http://127.0.0.1:3000 --site=vue    # every demo mounts in every framework, phone and desktop, light and dark
node scripts/layout.ts http://127.0.0.1:3000 --site=vue   # phones 360/393/430, light and dark, every framework, scrolled top to bottom: no sideways scroll, nothing past the edge, copy buttons clear of the code (`--pages=home,docs/getting-started` for a few)
BORGO_SITE=vue bunx borgo check --strict                  # borgo's own crawl of one site: links, canonicals, cards, phones
```

**A new release** of the packages reaches the site through `package.json` (`^0.5.0`): bump the range for a new minor, run `bun install` and commit `bun.lock`.

`bun run check` starts the build by itself and crawls the six sites, no browser needed: every link, every `#section` one names, canonicals and cards. CI runs it, since the build checks the links between the guide's files and not the ones the pages make.

The image is built from the root of the repository, because the site reads the packages:

```bash
docker build -f site/Dockerfile -t smart-state-site .
docker run --rm -p 127.0.0.1:3000:3000 smart-state-site
curl -H 'Host: svelte-smart-state.luigimicca.com' http://127.0.0.1:3000/llms.txt
```

`deploy/` holds what runs it in production: a compose file with one container on the `sites` network, and the six blocks piazza's caddy needs (`Caddyfile.snippet`), all pointing at it. Every address the old React, Vue and Nuxt sites had is a page of the new sites, so none needs a redirect.

The site is no package and no workspace: the packages' builds, tests and releases leave `site/` out.
