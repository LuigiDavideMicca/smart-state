import type { Head } from "borgo-framework";

// The address this site is served at, in one place: the canonical links, the
// sitemap, robots.txt, the feed and the social cards are all written under
// it. Moving the site to another name is this one line.
export const ORIGIN = "https://vue-smart-state.luigimicca.com";

export const NAME = "vue-smart-state";
export const REPO = "https://github.com/LuigiDavideMicca/vue-smart-state";
export const NPM = "https://www.npmjs.com/package/vue-smart-state";
export const RELEASES = `${REPO}/releases`;
export const ISSUES = `${REPO}/issues`;
export const SOURCE_OF_SITE = `${REPO}/tree/main/site`;
export const SPONSOR = "https://github.com/sponsors/LuigiDavideMicca";

// the family: one stored format, three frameworks, a site each
export const REACT_SITE = "https://smart-state.luigimicca.com";
export const NUXT_SITE = "https://nuxt-smart-state.luigimicca.com";
export const BORGO = "https://borgo.luigimicca.com";

export const AUTHOR = "Luigi Micca";
export const AUTHOR_SITE = "https://luigimicca.com";
export const AUTHOR_GITHUB = "https://github.com/LuigiDavideMicca";
export const BLOG_POST = "https://luigimicca.com/en/blog/persistent-state-in-vue-3-without-pinia";

export const INSTALL = "npm install vue-smart-state";

export const TAGLINE = "useState for Vue, grown up";
export const DESCRIPTION =
  "vue-smart-state is a typed useState composable for Vue 3: persistent, synced across tabs, with TTL, versioned migrations, schema validation, debounced writes, cookies the server can read and a storage key that can change. Zero dependencies, about 3.8 kB.";

// what a page's head is made of, the same way on every page: its title and
// words, and its canonical address. The image a shared link unfolds into is
// the page's card, which borgo names in the head on its own
export function seo(path: string, title: string, description: string = DESCRIPTION): Head {
  const url = ORIGIN + (path === "/" ? "/" : path);
  const full = title === NAME ? `${NAME} — ${TAGLINE}` : `${title} · ${NAME}`;
  const meta: Array<Record<string, string>> = [
    { name: "description", content: description },
    { name: "author", content: AUTHOR },
    { property: "og:site_name", content: NAME },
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
