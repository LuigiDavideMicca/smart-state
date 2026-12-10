import { defineLlms } from "borgo-framework";
import { COPY } from "@/lib/copies";
import { SITES, SITE_IDS, here } from "@/sites";
import { FWS, NAMES } from "@/widgets/shared";

// llms.txt, one per site: what the site is and where each page is, for the
// language models that read the web. One file answers for the six, each
// under its own origin
const siblings = () => ({
  title: "The family's sites",
  links: SITE_IDS.map((s) => ({ title: s === "family" ? "smart-state, every framework" : SITES[s].pkg, url: `${SITES[s].origin}/` })),
});

export const llms = defineLlms({
  title: ({ site }) => (here(site).id === "family" ? "smart-state" : here(site).pkg),
  // async since borgo 1.4.1: the generated content is imported when llms.txt
  // is asked for, not with this file
  summary: async ({ site }) => {
    const { id } = here(site);
    const { version } = await import("@/content.gen");
    return id === "family"
      ? `State that remembers, in every framework: persistent state for React, Vue, Nuxt, Solid, Svelte and plain JavaScript, with TTL, versioned migrations, schema validation, cross-tab sync, debounced writes and cookies for server rendering. One engine (@smart-state/core), one storage format, version ${version}, MIT.`
      : `${COPY[id].description} Version ${version}, MIT, part of the smart-state family.`;
  },
  sections: async ({ site }) => {
    const own = here(site);
    const gen = await import("@/content.gen");
    const pages = (docs: Array<{ slug: string; title: string; description: string }>) => docs.map((d) => ({ title: d.title, url: `/docs/${d.slug}`, description: d.description }));
    if (own.id === "family") {
      return [
        { title: "Docs", links: pages(gen.docs) },
        { title: "Frameworks", links: FWS.map((fw) => ({ title: NAMES[fw], url: `/${fw}`, description: `smart-state in ${NAMES[fw]}` })) },
        {
          title: "Optional",
          links: [
            { title: "Migrating to @smart-state/*", url: "/migrate", description: "from smart-state, vue-smart-state and nuxt-smart-state 0.4" },
            { title: "Changelog", url: "/changelog", description: "every release of every package" },
          ],
        },
        siblings(),
      ];
    }
    const c = COPY[own.id];
    return [
      { title: "Docs", links: pages(c.docs) },
      {
        title: "Optional",
        links: [
          { title: c.examples.title, url: "/examples", description: c.examples.description },
          ...(c.migrate ? [{ title: c.migrate.title, url: "/migrate", description: c.migrate.description }] : []),
          { title: "Changelog", url: "/changelog", description: `every release of ${own.pkg}` },
        ],
      },
      siblings(),
    ];
  },
  revalidate: 3600,
});
