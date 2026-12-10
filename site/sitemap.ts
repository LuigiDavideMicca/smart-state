import { defineSitemap } from "borgo-framework";
import { here } from "@/sites";
import { FWS } from "@/widgets/shared";

// Every page, from the same lists the pages are rendered from. The six sites
// share one set of page files and each answers some of them only (a
// framework's site has /examples, the family's has /react…), so nothing is
// listed by its file: each site names its own, and borgo writes them under
// that site's origin
export const sitemap = defineSitemap({
  routes: false,
  entries: async ({ site }) => {
    const { id } = here(site);
    const { docs, sites } = await import("@/content.gen");
    if (id === "family") {
      return [
        { path: "/", priority: 1 },
        ...FWS.map((fw) => ({ path: `/${fw}`, priority: 0.9 })),
        { path: "/docs", priority: 0.9 },
        ...docs.map((d) => ({ path: `/docs/${d.slug}`, changeFrequency: "monthly" as const })),
        { path: "/migrate", priority: 0.6 },
        { path: "/changelog", priority: 0.5 },
      ];
    }
    const own = sites[id];
    return [
      { path: "/", priority: 1 },
      { path: "/docs", priority: 0.9 },
      { path: "/examples", priority: 0.9 },
      ...own.docs.map((d) => ({ path: `/docs/${d.slug}`, changeFrequency: "monthly" as const })),
      ...(own.migrate ? [{ path: "/migrate", priority: 0.6 }] : []),
      { path: "/changelog", priority: 0.5 },
    ];
  },
  revalidate: 3600,
});
