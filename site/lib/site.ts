import type { Head } from "borgo-framework";
import { SITES, isSiteId, type SiteId, type SiteInfo } from "@/lib/sites";

// Which of the six sites this process serves: SITE in the environment, the
// family's when unset. Read on the server only (the render service renders
// pages from source, so one image serves any of them); in a browser bundle
// there is no process, and nothing there needs it.
const asked = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.SITE;
if (asked && !isSiteId(asked)) throw new Error(`SITE=${asked}: not one of ${Object.keys(SITES).join(", ")}`);
export const SITE: SiteId = asked && isSiteId(asked) ? asked : "family";
export const THIS: SiteInfo = SITES[SITE];
export const IS_FAMILY = SITE === "family";

// The address this site is served at: the canonical links, the sitemap,
// robots.txt, the feed and the social cards are all written under it. The
// names live in lib/sites.ts.
export const ORIGIN = THIS.origin;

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
  "smart-state is state that remembers, for React, Vue, Nuxt, Solid, Svelte and plain JavaScript: persistent, shared across components, tabs and frameworks, with TTL, versioned migrations, schema validation and debounced writes. About 4 kB, zero dependencies.";

// what a page's head is made of, the same way on every page: its title and
// words, and its canonical address. The image a shared link unfolds into is
// the page's card, which borgo names in the head on its own
export function seo(path: string, title: string, description: string = DESCRIPTION, whole = false): Head {
  const url = ORIGIN + (path === "/" ? "/" : path);
  // `whole`: the title is already the page's full title (a framework site's home)
  const full = whole ? title : title === "smart-state" ? `smart-state — ${TAGLINE}` : `${title} · ${THIS.brand}`;
  const meta: Array<Record<string, string>> = [
    { name: "description", content: description },
    { name: "author", content: AUTHOR },
    { property: "og:site_name", content: THIS.brand },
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
