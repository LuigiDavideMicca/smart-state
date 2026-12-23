import { defineSites, type Site } from "borgo-framework";

// The six sites this one app serves, from one process: the family's, and one
// per framework. borgo decides which site a request is for from its Host,
// and everything that names an address (canonical links, the sitemap,
// robots.txt, the feed, llms.txt, the social cards) is written under that
// site's own origin. A page reads its site with useSite(), a loader and a
// head from their context.
//
// Safe in the browser too: nothing here reads the environment.
export const SITE_IDS = ["family", "react", "vue", "nuxt", "solid", "svelte"] as const;
export type SiteId = (typeof SITE_IDS)[number];
export type ChildId = Exclude<SiteId, "family">;
export const CHILD_IDS = SITE_IDS.filter((s): s is ChildId => s !== "family");

/** the packages with a changelog, @smart-state/<package> */
export const PACKAGES = ["core", ...CHILD_IDS] as const;

export const isSiteId = (v: unknown): v is SiteId => typeof v === "string" && (SITE_IDS as readonly string[]).includes(v);
export const isChildId = (v: unknown): v is ChildId => isSiteId(v) && v !== "family";

/** what a page reads of its site: useSite<SiteData>().data */
export type SiteData = {
  /** the host it is served at */
  host: string;
  /** what the site is called, in the brand and the titles */
  brand: string;
  /** the framework's name, or "smart-state" for the family */
  name: string;
  /** the package the site is about */
  pkg: string;
  /** the name the package had before 0.5.0, where it had one */
  old?: string;
};
export type SiteInfo = SiteData & { id: SiteId; origin: string };

// each site's words, and Umami's website id: visits are counted per site
const DECLARED: Record<SiteId, SiteData & { umami: string }> = {
  family: { host: "smart-state.luigimicca.com", brand: "smart-state", name: "smart-state", pkg: "@smart-state/core", umami: "6751d532-c316-4080-99db-799d518db5f0" },
  react: { host: "react-smart-state.luigimicca.com", brand: "react-smart-state", name: "React", pkg: "@smart-state/react", old: "smart-state", umami: "e7231413-37c7-4fc0-8067-d9c83d998686" },
  vue: { host: "vue-smart-state.luigimicca.com", brand: "vue-smart-state", name: "Vue", pkg: "@smart-state/vue", old: "vue-smart-state", umami: "bb7acf30-495c-424e-8cad-85c104478e61" },
  nuxt: { host: "nuxt-smart-state.luigimicca.com", brand: "nuxt-smart-state", name: "Nuxt", pkg: "@smart-state/nuxt", old: "nuxt-smart-state", umami: "037c89cb-da02-423b-8d31-608f6e739ad7" },
  solid: { host: "solid-smart-state.luigimicca.com", brand: "solid-smart-state", name: "Solid", pkg: "@smart-state/solid", umami: "d5c551e2-d12d-4f95-add0-7dfe8e13d002" },
  svelte: { host: "svelte-smart-state.luigimicca.com", brand: "svelte-smart-state", name: "Svelte", pkg: "@smart-state/svelte", umami: "04c57130-96c8-459d-a966-5de6345099bb" },
};

const declare = (id: SiteId) => {
  const { umami, ...data } = DECLARED[id];
  return {
    origin: `https://${data.host}`,
    data: data as SiteData,
    // the visit counter: Umami, on the same server, at each host's own /_u/,
    // under each site's own id. No cookie, no IP address kept, and no query
    // string: a search or a token in an address never reaches the counter
    analytics: {
      src: "/_u/script.js",
      attributes: { "data-website-id": umami, "data-host-url": `https://${data.host}/_u`, "data-domains": data.host, "data-exclude-search": "true" },
    },
  };
};

export const sites = defineSites({
  default: "family",
  sites: {
    family: declare("family"),
    react: declare("react"),
    vue: declare("vue"),
    nuxt: declare("nuxt"),
    solid: declare("solid"),
    svelte: declare("svelte"),
  },
});

/** every site by id, for the links from one site to another */
export const SITES = Object.fromEntries(SITE_IDS.map((id) => [id, { id, origin: sites.sites[id].origin, ...sites.sites[id].data }])) as Record<SiteId, SiteInfo>;
export const FAMILY_ORIGIN = SITES.family.origin;
/** a framework's own site, for the links from the family site to it */
export const siteOf = (fw: string): SiteInfo | null => (isChildId(fw) ? SITES[fw] : null);

/** the site a loader, a head or a card was handed in its context, typed */
export type Here = SiteInfo;
export function here(site: Site | undefined): Here {
  if (!site || !isSiteId(site.id)) throw new Error("no site in the context: sites.ts names the six");
  return SITES[site.id];
}
