import { defineFeeds } from "borgo-framework";
import { AUTHOR, AUTHOR_SITE, IS_FAMILY, ORIGIN, THIS } from "@/lib/site";

// the releases as an Atom feed: subscribe and hear of the next one. The
// family's names every package; a framework's site, its own
export const feeds = defineFeeds({
  origin: ORIGIN,
  feeds: [
    {
      path: "/changelog/feed.xml",
      format: "atom",
      title: IS_FAMILY ? "smart-state releases" : `${THIS.pkg} releases`,
      description: IS_FAMILY
        ? "Every release of the smart-state family: state that remembers, in every framework."
        : `Every release of ${THIS.pkg}, the ${THIS.name} package of the smart-state family.`,
      link: "/changelog",
      author: { name: AUTHOR, url: AUTHOR_SITE },
      items: async () => {
        const { releases } = await import("@/content.gen");
        return releases
          .filter((r) => IS_FAMILY || r.pkg === THIS.pkg)
          .map((r) => ({
            title: `${r.pkg} ${r.version}`,
            // a feed address is a path with no fragment: every release links the
            // changelog, and the id tells them apart
            url: "/changelog",
            id: `tag:${new URL(ORIGIN).host},${r.date}:${r.pkg}@${r.version}`,
            date: r.date,
            summary: r.summary,
            content: r.html,
          }));
      },
      revalidate: 3600,
    },
  ],
});
