import type { Head } from "borgo-framework";

// The address this site is served at, in one place: the canonical links, the
// sitemap, robots.txt, the feed and the social cards are all written under
// it. Moving the site to another name is this one line.
export const ORIGIN = "https://smart-state.luigimicca.com";

export const REPO = "https://github.com/LuigiDavideMicca/smart-state";
export const NPM = "https://www.npmjs.com/package/smart-state";
export const RELEASES = `${REPO}/releases`;
export const ISSUES = `${REPO}/issues`;
export const SOURCE_OF_SITE = `${REPO}/tree/main/site`;
export const SPONSOR = "https://github.com/sponsors/LuigiDavideMicca";

export const VUE_REPO = "https://github.com/LuigiDavideMicca/vue-smart-state";
export const NUXT_REPO = "https://github.com/LuigiDavideMicca/nuxt-smart-state";
export const BORGO = "https://borgo.luigimicca.com";

export const AUTHOR = "Luigi Micca";
export const AUTHOR_SITE = "https://luigimicca.com";
export const AUTHOR_GITHUB = "https://github.com/LuigiDavideMicca";
export const BLOG_POST = "https://luigimicca.com/en/blog/persistent-state-in-react-and-nextjs";

export const INSTALL = "npm install smart-state";

export const TAGLINE = "React's useState, grown up";
export const DESCRIPTION =
  "smart-state is React's useState, grown up: persistent, shared across components and tabs, with TTL, versioned migrations, schema validation and debounced writes. No provider, zero dependencies, ~3.5 kB.";

// what a page's head is made of, the same way on every page: its title and
// words, and its canonical address. The image a shared link unfolds into is
// the page's card, which borgo names in the head on its own
export function seo(path: string, title: string, description: string = DESCRIPTION): Head {
  const url = ORIGIN + (path === "/" ? "/" : path);
  const full = title === "smart-state" ? `smart-state — ${TAGLINE}` : `${title} · smart-state`;
  const meta: Array<Record<string, string>> = [
    { name: "description", content: description },
    { name: "author", content: AUTHOR },
    { property: "og:site_name", content: "smart-state" },
    { property: "og:type", content: path.startsWith("/docs/") ? "article" : "website" },
    { property: "og:title", content: full },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { name: "twitter:title", content: full },
    { name: "twitter:description", content: description },
  ];
  return { title: full, lang: "en", meta, links: [{ rel: "canonical", href: url }] };
}

export const ld = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
