import type { Head, HeadContext } from "borgo-framework";
import type { Theme } from "@/lib/theme";

// The address this site is served at, in one place: the canonical links, the
// sitemap, robots.txt, the feed and the social cards are all written under
// it. Moving the site to another name is this one line.
export const ORIGIN = "https://nuxt-smart-state.luigimicca.com";

export const REPO = "https://github.com/LuigiDavideMicca/nuxt-smart-state";
export const NPM = "https://www.npmjs.com/package/nuxt-smart-state";
export const RELEASES = `${REPO}/releases`;
export const ISSUES = `${REPO}/issues`;
export const SOURCE_OF_SITE = `${REPO}/tree/main/site`;
export const SPONSOR = "https://github.com/sponsors/LuigiDavideMicca";

// the family: the composable this module wraps, and the React sibling
export const VUE_SITE = "https://vue-smart-state.luigimicca.com";
export const VUE_REPO = "https://github.com/LuigiDavideMicca/vue-smart-state";
export const REACT_SITE = "https://smart-state.luigimicca.com";
export const REACT_REPO = "https://github.com/LuigiDavideMicca/smart-state";
export const BORGO = "https://borgo.luigimicca.com";

export const AUTHOR = "Luigi Micca";
export const AUTHOR_SITE = "https://luigimicca.com";
export const AUTHOR_GITHUB = "https://github.com/LuigiDavideMicca";
export const BLOG_POST = "https://luigimicca.com/en/blog/persistent-state-in-vue-3-without-pinia";

export const INSTALL = "npm install nuxt-smart-state";

export const TAGLINE = "persistent state for Nuxt, right from the first byte";
export const DESCRIPTION =
  "nuxt-smart-state is a Nuxt 3 and 4 module for vue-smart-state: an auto-imported, SSR-safe useSmartState with cookies the server can read, so a stored theme renders right on the first paint. Persistence, payload transfer, cross-tab sync, TTL, schema validation, versioned migrations and debounced writes.";

// the colours of the browser's own chrome, per theme
const BAR: Record<Theme, string> = { light: "#F4F5F7", dark: "#08090D" };

// the theme the frame's loader read from the visitor's cookie, null when
// there is none and the page follows the system
export const themeOf = (context?: HeadContext): Theme | null => {
  const frame = context?.layouts?.[0] as { theme?: Theme | null } | null | undefined;
  return frame?.theme ?? null;
};

// the bar colour follows the theme the server rendered: one colour when the
// visitor chose, the system's two otherwise
export const themeColor = (theme: Theme | null): Array<Record<string, string>> =>
  theme
    ? [{ name: "theme-color", content: BAR[theme] }]
    : [
        { name: "theme-color", content: BAR.light, media: "(prefers-color-scheme: light)" },
        { name: "theme-color", content: BAR.dark, media: "(prefers-color-scheme: dark)" },
      ];

// what a page's head is made of, the same way on every page: its title and
// words, and its canonical address. The image a shared link unfolds into is
// the page's card, which borgo names in the head on its own
export function seo(path: string, title: string, description: string = DESCRIPTION, context?: HeadContext): Head {
  const url = ORIGIN + (path === "/" ? "/" : path);
  const full = title === "nuxt-smart-state" ? `nuxt-smart-state — ${TAGLINE}` : `${title} · nuxt-smart-state`;
  const meta: Array<Record<string, string>> = [
    { name: "description", content: description },
    { name: "author", content: AUTHOR },
    ...themeColor(themeOf(context)),
    { property: "og:site_name", content: "nuxt-smart-state" },
    { property: "og:type", content: path.startsWith("/docs/") ? "article" : "website" },
    { property: "og:title", content: full },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { name: "twitter:title", content: full },
    { name: "twitter:description", content: description },
  ];
  return { title: full, lang: "en", meta, links: [{ rel: "canonical", href: url }] };
}

export const ld = (value: unknown) => JSON.stringify(value).replace(/</g, "\u003c");
