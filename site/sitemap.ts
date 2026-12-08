import { defineSitemap } from "borgo-framework";
import { IS_FAMILY, ORIGIN, SITE } from "@/lib/site";
import { FWS } from "@/widgets/shared";

// Every page, from the same lists the pages are rendered from. The six sites
// share one set of page files and each answers some of them only (a
// framework's site has /examples, the family's has /react…), so nothing is
// listed by its file: each site names its own, under its own origin
export const sitemap = defineSitemap({
  origin: ORIGIN,
  routes: false,
  entries: async () => {
    const { docs, sites } = await import("@/content.gen");
    if (IS_FAMILY) {
      return [
        { path: "/", priority: 1 },
        ...FWS.map((fw) => ({ path: `/${fw}`, priority: 0.9 })),
        { path: "/docs", priority: 0.9 },
        ...docs.map((d) => ({ path: `/docs/${d.slug}`, changeFrequency: "monthly" as const })),
        { path: "/migrate", priority: 0.6 },
        { path: "/changelog", priority: 0.5 },
      ];
    }
    const own = sites[SITE as keyof typeof sites];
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
