import { content } from "borgo-framework";
import { PACKAGES, type Here, type SiteId } from "@/sites";

// content.ts's collections, as the pages show them (server only: loaders,
// the sitemap, the feed, llms.txt)

// minutes of reading, as this site has always counted them: 220 words each,
// the cells of a table's row run together. An entry's own `minutes` count each
// cell, and say one more on seven pages
const minutes = (html: string) =>
  Math.max(1, Math.round(`${html}\n`.replace(/(<\/?t[^>]*>)\n/g, "$1").replace(/<[^>]+>/g, "").split(/\s+/).length / 220));

/** the guide of a site, in reading order */
export const guideOf = (site: SiteId) =>
  content.getCollection(`docs-${site}`).map(({ slug, html, toc, file, data }) => ({ ...data, slug, html, toc, minutes: minutes(html), source: `site/${file}` }));
export type Doc = ReturnType<typeof guideOf>[number];

/** the guide's sidebar: its groups, each with its pages */
export const groupsOf = (docs: Doc[]) => [...Map.groupBy(docs, (d) => d.group)].map(([name, pages]) => ({ name, pages }));

/** a page of one article, /migrate or /examples: undefined on a site without it */
export function articleOf(site: SiteId, slug: "examples" | "migrate") {
  const entry = content.getEntry(`pages-${site}`, slug);
  return entry && { ...entry.data, html: entry.html, toc: entry.toc };
}

/** the releases a site names, newest first: every package's, or its own package's */
export function releasesOf(site: Here) {
  return PACKAGES.filter((name) => site.id === "family" || site.id === name)
    .flatMap((name) =>
      content.getCollection(`releases-${name}`).map(({ title: version, data, html, markdown }) => {
        const items = [...markdown.matchAll(/^\* (.+?) \(\[/gm)].map((m) => m[1]);
        return {
          ...data,
          pkg: `@smart-state/${name}`,
          version,
          html: html
            // a release is a heading of the page already: its sections go one level down
            .replace(/<h3 id="([^"]*)">(.*?)<a class="anchor".*?<\/h3>/g, '<h4 id="$1"><a class="anchor" href="#$1" aria-hidden="true" tabindex="-1">#</a>$2</h4>')
            // commit links are the hash in brackets: shown short, as a reference
            .replace(/\(<a href="([^"]+\/commit\/[0-9a-f]+)" rel="noopener">([0-9a-f]{7})<\/a>\)/g, '<a class="sha" href="$1" rel="noopener">$2</a>'),
          summary: items.slice(0, 3).join("; ") + (items.length > 3 ? `; and ${items.length - 3} more` : ""),
        };
      }),
    )
    .sort((a, b) => (a.date === b.date ? a.pkg.localeCompare(b.pkg) : a.date < b.date ? 1 : -1));
}

/** whether a version is in a changelog, or still to come */
export const isReleased = (version: string) => PACKAGES.some((name) => content.getEntry(`releases-${name}`, version));
