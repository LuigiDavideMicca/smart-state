# The site of vue-smart-state

[vue-smart-state.luigimicca.com](https://vue-smart-state.luigimicca.com) is a [borgo](https://borgo.luigimicca.com) app. Its demos run the published `vue-smart-state` from npm, with Vue, the way anybody's app would, and not the source in `../src`.

- **Pages** (`pages/`) are React, rendered on the server: every one exports `hydrate = false`, so there is no page bundle, and every page but the error pages is rendered once and shared (`revalidate`). Two small scripts in `public/` settle the theme before the first paint (`theme.js`) and do the copy buttons, the menu and the reveal on scroll (`site.js`).
- **What moves is Vue** (`vue/`): the visit counter in the hero, the six demos, and the theme toggle, which is itself a `vue-smart-state` made at module level and synced across tabs. `scripts/vue.ts` bundles them, with Vue's runtime and the package, into `public/vue/app.js` (and its `.br`/`.gz`), which `index.html` loads as a same-origin module. A page marks where an app goes with `data-vue="…"`, drawing its empty shape there; `vue/main.ts` mounts the app in its place. The components are render functions (`h()`): the runtime build of Vue has no template compiler, so nothing evaluates a string and the default Content-Security-Policy, `script-src 'self' 'nonce-…'`, needs no change. The build fails if the bundle ever contains `eval(` or `new Function`.
- **The guide** is written in `docs/`, one Markdown file per page, from the package's README and source. `scripts/content.ts` renders it, the package's `../CHANGELOG.md` and version, and the code samples of the demos (`lib/snippets.ts`) into `content.gen.ts`, and fails the build on a link inside the site that leads nowhere.
- **borgo 1.3**: self-hosted fonts (`fonts.ts`, `fonts/`), a social card per page (`lib/card.tsx`, drawn with satori and resvg), `sitemap.ts`, `robots.ts`, and an Atom feed of the releases (`feeds.ts`, at `/changelog/feed.xml`).
- **The address** is one constant, `ORIGIN` in `lib/site.ts`: the canonical links, the sitemap, robots.txt, the feed and the cards are all written under it. `deploy/Caddyfile.snippet` names the host too.

There is no Go code of its own: `main.go` only starts borgo's front.

```bash
bun install
go mod tidy
bun run dev          # http://localhost:3000
bun run typecheck
bun run build && bun run start
```

The image is built from the root of the repository, because the changelog page and the version come from the package's own files:

```bash
docker build -f site/Dockerfile -t vue-smart-state-site .
docker run --rm -p 3000:3000 vue-smart-state-site
```

`deploy/` holds what runs it in production: a compose file with one container, `vue-smart-state-site`, on the network piazza's caddy already serves, and the block that caddy needs.

The site is not part of the npm package (`files` in `../package.json` is `dist` alone), and the package's typecheck, tests and build leave `site/` out.
