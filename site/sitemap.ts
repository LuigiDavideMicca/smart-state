import { defineSitemap } from "borgo-framework";
import { ORIGIN } from "@/lib/site";
import { FWS } from "@/widgets/shared";

// every page without a param comes on its own; the frameworks' pages and the
// guide's are added from the same lists the pages are rendered from
export const sitemap = defineSitemap({
  origin: ORIGIN,
  entries: async () => {
    const { docs } = await import("@/content.gen");
    return [
      { path: "/", priority: 1 },
      ...FWS.map((fw) => ({ path: `/${fw}`, priority: 0.9 })),
      ...docs.map((d) => ({ path: `/docs/${d.slug}`, changeFrequency: "monthly" as const })),
    ];
  },
  revalidate: 3600,
});
