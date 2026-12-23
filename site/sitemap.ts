import { content, defineSitemap } from "borgo-framework";
import { here } from "@/sites";
import { FWS } from "@/widgets/shared";

// Every page, from the same lists the pages are rendered from. The six sites
// share one set of page files and each answers some of them only (a
// framework's site has /examples, the family's has /react…), so nothing is
// listed by its file: each site names its own, and borgo writes them under
// that site's origin
export const sitemap = defineSitemap({
  routes: false,
  entries: ({ site }) => {
    const { id } = here(site);
    const has = (slug: string) => content.getEntry(`pages-${id}`, slug) !== undefined;
    return [
      { path: "/", priority: 1 },
      ...(id === "family" ? FWS.map((fw) => ({ path: `/${fw}`, priority: 0.9 })) : []),
      { path: "/docs", priority: 0.9 },
      ...(has("examples") ? [{ path: "/examples", priority: 0.9 }] : []),
      ...content.sitemap(`docs-${id}`).map((page) => ({ ...page, changeFrequency: "monthly" as const })),
      ...(has("migrate") ? [{ path: "/migrate", priority: 0.6 }] : []),
      { path: "/changelog", priority: 0.5 },
    ];
  },
  revalidate: 3600,
});
