import { defineSitemap } from "borgo-framework";
import { ORIGIN } from "@/lib/site";

// every page without a param comes on its own; the guide's pages are added
// from the same content the docs are rendered from
export const sitemap = defineSitemap({
  origin: ORIGIN,
  entries: async () => {
    const { docs } = await import("@/content.gen");
    return [{ path: "/", priority: 1 }, ...docs.map((d) => ({ path: `/docs/${d.slug}`, changeFrequency: "monthly" as const }))];
  },
  revalidate: 3600,
});
