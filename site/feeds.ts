import { defineFeeds } from "borgo-framework";
import { AUTHOR, AUTHOR_SITE, ORIGIN } from "@/lib/site";

// the releases of every package of the family, as an Atom feed: subscribe
// and hear of the next one
export const feeds = defineFeeds({
  origin: ORIGIN,
  feeds: [
    {
      path: "/changelog/feed.xml",
      format: "atom",
      title: "smart-state releases",
      description: "Every release of the smart-state family: state that remembers, in every framework.",
      link: "/changelog",
      author: { name: AUTHOR, url: AUTHOR_SITE },
      items: async () => {
        const { releases } = await import("@/content.gen");
        return releases.map((r) => ({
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
