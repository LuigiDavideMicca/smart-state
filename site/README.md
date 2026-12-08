# The site of smart-state

[smart-state.luigimicca.com](https://smart-state.luigimicca.com) is a [borgo](https://borgo.luigimicca.com) app. Its demos run the published `smart-state` from npm, the way anybody's app would, and not the source in `../src`.

- **Pages** (`pages/`): every one exports `hydrate = false`, so there is no page bundle, and every page but the error pages is rendered once and shared (`revalidate`). Two small scripts in `public/` settle the theme before the first paint (`theme.js`) and do the copy buttons, the menu and the reveal on scroll (`site.js`).
- **Islands** (`islands/`) are what moves: the visit counter in the hero, the five demos, and the theme toggle, which is itself a `useSmartState` synced across tabs.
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
docker build -f site/Dockerfile -t smart-state-site .
docker run --rm -p 3000:3000 smart-state-site
```

`deploy/` holds what runs it in production: a compose file with one container on the network piazza's caddy already serves, and the block that caddy needs.

The site is not part of the npm package (`files` in `../package.json` is `dist` alone), and the package's typecheck, tests and build leave `site/` out.
