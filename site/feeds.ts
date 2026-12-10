import { defineFeeds } from "borgo-framework";
import { AUTHOR, AUTHOR_SITE } from "@/lib/site";
import { here } from "@/sites";

// the releases as an Atom feed: subscribe and hear of the next one. The
// family's names every package; a framework's site, its own
export const feeds = defineFeeds({
  feeds: [
    {
      path: "/changelog/feed.xml",
      format: "atom",
      title: ({ site }) => (here(site).id === "family" ? "smart-state releases" : `${here(site).pkg} releases`),
      description: ({ site }) =>
        here(site).id === "family"
          ? "Every release of the smart-state family: state that remembers, in every framework."
          : `Every release of ${here(site).pkg}, the ${here(site).name} package of the smart-state family.`,
      link: "/changelog",
      author: { name: AUTHOR, url: AUTHOR_SITE },
      items: async ({ site }) => {
        const own = here(site);
        const { releases } = await import("@/content.gen");
        return releases
          .filter((r) => own.id === "family" || r.pkg === own.pkg)
          .map((r) => ({
            title: `${r.pkg} ${r.version}`,
            // a feed address is a path with no fragment: every release links the
            // changelog, and the id tells them apart
            url: "/changelog",
            id: `tag:${own.host},${r.date}:${r.pkg}@${r.version}`,
            date: r.date,
            summary: r.summary,
            content: r.html,
          }));
      },
      revalidate: 3600,
    },
  ],
});
