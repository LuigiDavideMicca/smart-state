import type { Head } from "borgo-framework";
import type { Here } from "@/sites";

// What the six sites share: the addresses outside them and the words of the
// family. Which site a page is on is borgo's to say (sites.ts): a loader and
// a head read it from their context, a component with useSite().

// Flipped to true on launch day, once 0.5.0 is on npm: it drops "coming
// soon" from the home page. The one switch of the launch in this file;
// moving the demos onto the published packages is the commit on the
// family/site-npm branch (see README.md).
export const LAUNCHED = true;

export const REPO = "https://github.com/LuigiDavideMicca/smart-state";
export const NPM_ORG = "https://www.npmjs.com/org/smart-state";
export const npm = (pkg: string) => `https://www.npmjs.com/package/${pkg}`;
export const RELEASES = `${REPO}/releases`;
export const ISSUES = `${REPO}/issues`;
export const SOURCE_OF_SITE = `${REPO}/tree/main/site`;
export const SPONSOR = "https://github.com/sponsors/LuigiDavideMicca";
export const BORGO = "https://borgo.luigimicca.com";

export const AUTHOR = "Luigi Micca";
export const AUTHOR_SITE = "https://luigimicca.com";
export const AUTHOR_GITHUB = "https://github.com/LuigiDavideMicca";
export const BLOG_POST = "https://luigimicca.com/en/blog/persistent-state-in-react-and-nextjs";

export const TAGLINE = "State that remembers, in every framework";
export const DESCRIPTION =
  "smart-state is state that remembers, for React, Vue, Nuxt, Solid, Svelte and plain JavaScript: persistent, shared across components, tabs and frameworks, with TTL, versioned migrations, schema validation and debounced writes. About 5 kB, zero dependencies.";

// the icon in the tab: a framework's site wears its colour there too. It
// takes the place of index.html's, so every head names it, the 404's and the
// 500's as well
export const icon = (site: Here) => ({ rel: "icon", href: site.id === "family" ? "/favicon.svg" : `/favicon-${site.id}.svg`, type: "image/svg+xml" });

// what a page's head is made of, the same way on every page: its title and
// words, and its canonical address under its site's origin. The image a
// shared link unfolds into is the page's card, which borgo names in the head
// on its own; `jsonLd` is what a search engine reads of the page
export function seo(site: Here, path: string, title: string, description: string = DESCRIPTION, opts: { whole?: boolean; jsonLd?: Head["jsonLd"] } = {}): Head {
  const url = site.origin + (path === "/" ? "/" : path);
  // `whole`: the title is already the page's full title (a framework site's home)
  const full = opts.whole ? title : title === "smart-state" ? `smart-state — ${TAGLINE}` : `${title} · ${site.brand}`;
  const meta: Array<Record<string, string>> = [
    { name: "description", content: description },
    { name: "author", content: AUTHOR },
    { property: "og:site_name", content: site.brand },
    { property: "og:type", content: path.startsWith("/docs/") ? "article" : "website" },
    { property: "og:title", content: full },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { name: "twitter:title", content: full },
    { name: "twitter:description", content: description },
  ];
  return { title: full, lang: "en", meta, links: [{ rel: "canonical", href: url }, icon(site)], ...(opts.jsonLd ? { jsonLd: opts.jsonLd } : {}) };
}
