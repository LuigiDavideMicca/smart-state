# The site of nuxt-smart-state

[nuxt-smart-state.luigimicca.com](https://nuxt-smart-state.luigimicca.com) is a [borgo](https://borgo.luigimicca.com) app. It is not a Nuxt app, so it shows the module's flagship, no flash of the wrong theme, by doing the same thing itself, and runs its Vue demos on the published `vue-smart-state` from npm, not on the source in `../src`.

- **The theme is server-rendered.** The frame's loader (`pages/_layout.tsx`) reads the `theme` cookie of the request with vue-smart-state's `readSmartCookie` (`lib/theme-server.ts`) and writes it into the first element of the body, `<div id="shell" data-theme="dark">`; the CSS keys off it through `:has()`. There is no theme script in the head. In the browser the cookie is written by `smart-state`, the React sibling (`lib/theme-client.ts`), in the family's envelope, `{"__vss":1,"value":"\"dark\"","v":1}`: the bytes `useCookieStorage()` writes in a Nuxt app with `version: 1`. `bun run test` holds the server's read to vue-smart-state's own fixtures.
- **No page is a shared cached copy** (`revalidate`): a copy is rendered for nobody, without cookies, and would paint everyone the system's theme. Every page is rendered per request.
- **Pages** (`pages/`) export `hydrate = false`, so there is no page bundle. `public/site.js` does the copy buttons, the menu and the reveal on scroll.
- **Islands** (`islands/`): the theme toggle, which the layout itself names (borgo ships the islands script to a page whose file or layout has an `<Island>`, not one a component does), and the hero's card, which shows what the server read from the visitor's request and reloads with another cookie.
- **The Vue demos** (`vue/demo.ts`) are bundled by `scripts/vue-demo.ts` with `bun build` into `public/vue/demo-<hash>.js`, a same-origin module script that borgo's default CSP allows. They use render functions, so nothing compiles a template in the browser and nothing needs `eval`; the script fails the build if the bundle contains either.
- **The guide** is written in `docs/`, one Markdown file per page, from the package's README and source. `scripts/content.ts` renders it, the package's `../CHANGELOG.md` and version, and the code samples (`lib/snippets.ts`) into `content.gen.ts`, and fails the build on a link inside the site that leads nowhere.
- **borgo 1.3**: self-hosted fonts (`fonts.ts`, `fonts/`), a social card per page (`lib/card.tsx`), `sitemap.ts`, `robots.ts`, and an Atom feed of the releases (`feeds.ts`, at `/changelog/feed.xml`).
- **The address** is one constant, `ORIGIN` in `lib/site.ts`: the canonical links, the sitemap, robots.txt, the feed and the cards are all written under it. `deploy/Caddyfile.snippet` names the host too.

There is no Go code of its own: `main.go` only starts borgo's front.

```bash
bun install
go mod tidy
bun run dev          # http://localhost:3000
bun run typecheck
bun run test
bun run build && bun run start
```

The image is built from the root of the repository, because the changelog page and the version come from the package's own files:

```bash
docker build -f site/Dockerfile -t nuxt-smart-state-site .
docker run --rm -p 3000:3000 nuxt-smart-state-site
```

`deploy/` holds what runs it in production: a compose file with one container, `nuxt-smart-state-site`, on the network piazza's caddy already serves, and the block that caddy needs.

The site is not part of the npm package (`files` in `../package.json` is `dist` alone), and the package's typecheck, tests and build leave `site/` out.
