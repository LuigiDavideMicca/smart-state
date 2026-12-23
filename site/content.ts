import { defineContent, type CollectionsOf } from "borgo-framework";
import { z } from "zod";
import { guideCode } from "./lib/code";
import { PACKAGES, SITE_IDS, type SiteId } from "./sites";

// What the six sites are written in, for borgo to render, check and keep:
// each site has its guide (docs-<site>, at /docs/…) and its pages of one
// article (pages-<site>, /migrate and /examples), and each package its
// releases, cut from its CHANGELOG.md. lib/content.ts reads them.

// one collection per name of a list, as "docs-react": the types keep the names
const each = <P extends string, N extends string, C>(prefix: P, names: readonly N[], collection: (name: N) => C) =>
  Object.fromEntries(names.map((name) => [`${prefix}-${name}`, collection(name)])) as Record<`${P}-${N}`, C>;

const markdown = { code: guideCode, externalLinks: { rel: "noopener" } };
const words = { title: z.string(), description: z.string() };

export const content = defineContent({
  collections: {
    // the guide, in the order of `order`, cut into `group`s for the sidebar
    ...each("docs", SITE_IDS, (site: SiteId) => ({
      ...markdown,
      site,
      dir: site === "family" ? "docs" : `sites/${site}/docs`,
      url: "/docs/[...slug]",
      schema: z.object({ ...words, group: z.string(), order: z.number() }),
      sort: (a: { data: { order: number } }, b: { data: { order: number } }) => a.data.order - b.data.order,
    })),
    ...each("pages", SITE_IDS, (site: SiteId) => ({
      ...markdown,
      site,
      dir: `sites/${site}/pages`,
      url: ({ slug }: { slug: string }) => `/${slug}`,
      schema: z.object({ ...words, h1: z.string(), h1em: z.string() }),
    })),
    // "## [1.0.0](https://…/compare/…) (2026-12-15)", as release-please writes it
    ...each("releases", PACKAGES, (pkg) => ({
      ...markdown,
      file: `../packages/${pkg}/CHANGELOG.md`,
      schema: z.object({ url: z.string(), date: z.string() }),
      split: {
        level: 2,
        entry: ({ raw }: { raw: string }) => {
          const [, version, url, date] = raw.match(/^\[([^\]]+)\]\(([^)]+)\)\s*\((\d{4}-\d{2}-\d{2})\)/) ?? [];
          return version ? { slug: version, title: version, data: { url, date } } : null;
        },
      },
    })),
  },
});

declare module "borgo-framework" {
  interface ContentCollections extends CollectionsOf<typeof content> {}
}
